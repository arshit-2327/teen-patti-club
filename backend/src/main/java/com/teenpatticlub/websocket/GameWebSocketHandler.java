package com.teenpatticlub.websocket;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.teenpatticlub.dto.RoomStateView;
import com.teenpatticlub.model.GamePhase;
import com.teenpatticlub.model.Player;
import com.teenpatticlub.model.Room;
import com.teenpatticlub.model.RoomConfig;
import com.teenpatticlub.service.GameService;
import com.teenpatticlub.service.RoomManager;
import com.teenpatticlub.service.WalletService;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.*;

@Component
public class GameWebSocketHandler extends TextWebSocketHandler {
    private static final Logger log = LoggerFactory.getLogger(GameWebSocketHandler.class);

    private record SessionMeta(String roomCode, String playerId, String sessionToken, boolean spectator) {}

    private final Map<String, SessionMeta> sessionMetas = new ConcurrentHashMap<>();
    private final Map<String, WebSocketSession> playerSessions = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2);

    private final RoomManager roomManager;
    private final GameService gameService;
    private final WalletService walletService;
    private final ObjectMapper objectMapper;

    public GameWebSocketHandler(
            RoomManager roomManager,
            GameService gameService,
            WalletService walletService,
            ObjectMapper objectMapper
    ) {
        this.roomManager = roomManager;
        this.gameService = gameService;
        this.walletService = walletService;
        this.objectMapper = objectMapper;

        scheduler.scheduleAtFixedRate(this::checkTurnTimeouts, 2, 2, TimeUnit.SECONDS);
        scheduler.scheduleAtFixedRate(this::cleanupExpiredRooms, 60, 60, TimeUnit.SECONDS);
    }

    @PreDestroy
    public void shutdown() {
        scheduler.shutdownNow();
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        var params = UriComponentsBuilder.fromUri(session.getUri()).build().getQueryParams();
        String roomCode = params.getFirst("roomCode");
        String playerId = params.getFirst("playerId");
        String token = params.getFirst("sessionToken");

        if (roomCode == null || playerId == null || token == null) {
            sendErrorAndClose(session, "Missing authentication parameters.");
            return;
        }

        var roomOpt = roomManager.findRoom(roomCode);
        if (roomOpt.isEmpty()) {
            sendErrorAndClose(session, "Room not found.");
            return;
        }

        Room room = roomOpt.get();
        if (room.getRemovedPlayerIds().contains(playerId) || room.getRemovedSessionTokens().contains(token)) {
            sendErrorAndClose(session, "You were removed from this table by the host.");
            return;
        }

        var playerOpt = room.findPlayerBySessionToken(token);
        var specOpt = room.findSpectatorBySessionToken(token);
        boolean isSpectator = false;
        if (playerOpt.isPresent() && playerOpt.get().getId().equals(playerId)) {
            // Player authenticated
        } else if (specOpt.isPresent() && specOpt.get().id().equals(playerId)) {
            isSpectator = true;
        } else {
            sendErrorAndClose(session, "Invalid session credentials.");
            return;
        }

        // Prevent multiple active sessions from controlling the same player/spectator
        WebSocketSession existing = playerSessions.put(playerId, session);
        if (existing != null && existing.isOpen() && !existing.getId().equals(session.getId())) {
            sessionMetas.remove(existing.getId());
            try {
                existing.close(CloseStatus.POLICY_VIOLATION.withReason("Replaced by newer session"));
            } catch (IOException ignored) {}
        }

        sessionMetas.put(session.getId(), new SessionMeta(room.getCode(), playerId, token, isSpectator));
        if (!isSpectator) {
            Player player = playerOpt.get();
            boolean wasDisconnected = !player.isConnected();
            player.setConnected(true);
            if (wasDisconnected) {
                room.addActivity("ROOM", player.getName() + " reconnected.");
            }
        }
        room.touch();

        broadcastRoom(room);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        SessionMeta meta = sessionMetas.get(session.getId());
        if (meta == null) return;

        try {
            JsonNode node = objectMapper.readTree(message.getPayload());
            String type = node.path("type").asText("");
            if ("PING".equals(type)) {
                sendJson(session, Map.of("type", "PONG"));
                return;
            }

            Room room = roomManager.getRoomOrThrow(meta.roomCode());
            room.touch();
            if (meta.spectator() && !"LEAVE_ROOM".equals(type)) {
                throw new SecurityException("Spectators cannot perform game actions.");
            }
            String actionId = node.path("actionId").asText("");
            if (!actionId.isEmpty() && !gameService.markActionProcessed(room, actionId)) {
                return; // Duplicate action ignored idempotently
            }

            switch (type) {
                case "START_HAND" -> gameService.startHand(room, meta.playerId());
                case "SEE_CARDS" -> gameService.seeCards(room, meta.playerId());
                case "BET" -> gameService.bet(room, meta.playerId(), node.path("isRaise").asBoolean(false));
                case "PACK" -> gameService.pack(room, meta.playerId(), false);
                case "SIDE_SHOW" -> gameService.requestSideShow(room, meta.playerId());
                case "RESPOND_SIDE_SHOW" -> gameService.respondSideShow(room, meta.playerId(), node.path("accept").asBoolean(false));
                case "CALL_SHOW" -> gameService.callShow(room, meta.playerId());
                case "TOP_UP" -> {
                    String targetId = node.path("targetPlayerId").asText(meta.playerId());
                    long amount = node.path("amount").asLong(0);
                    room.getLock().lock();
                    try {
                        walletService.topUpTokens(room, meta.playerId(), targetId, amount);
                    } finally {
                        room.getLock().unlock();
                    }
                }
                case "ADD_BOT" -> roomManager.addBot(room, meta.playerId());
                case "TOGGLE_READY" -> roomManager.toggleReady(room, meta.playerId());
                case "REMOVE_PLAYER" -> {
                    String targetId = node.path("targetPlayerId").asText("");
                    roomManager.removePlayerPreGame(room, meta.playerId(), targetId);
                    notifyAndKick(targetId, "You have been removed from the table by the host.");
                }
                case "UPDATE_CONFIG" -> {
                    RoomConfig cfg = objectMapper.treeToValue(node.path("config"), RoomConfig.class);
                    roomManager.updateConfig(room, meta.playerId(), cfg);
                }
                case "LEAVE_ROOM" -> {
                    room.getLock().lock();
                    try {
                        if (room.getPhase() == GamePhase.PLAYING) {
                            gameService.pack(room, meta.playerId(), true);
                        }
                    } finally {
                        room.getLock().unlock();
                    }
                    roomManager.leaveRoom(room, meta.playerId());
                    sessionMetas.remove(session.getId());
                    playerSessions.remove(meta.playerId(), session);
                    sendJson(session, Map.of("type", "LEFT_ROOM"));
                    if (roomManager.findRoom(room.getCode()).isPresent()) {
                        broadcastRoom(room);
                    }
                    return;
                }
                default -> throw new IllegalArgumentException("Unknown action: " + type);
            }

            broadcastRoom(room);
            scheduleBotIfNeeded(room);
        } catch (Exception e) {
            sendJson(session, Map.of("type", "ERROR", "message", e.getMessage() != null ? e.getMessage() : "Action failed"));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        SessionMeta meta = sessionMetas.remove(session.getId());
        if (meta == null) return;
        playerSessions.remove(meta.playerId(), session);

        roomManager.findRoom(meta.roomCode()).ifPresent(room -> {
            if (meta.spectator()) {
                room.findSpectator(meta.playerId()).ifPresent(spec -> {
                    room.getSpectators().remove(spec);
                    room.addActivity("ROOM", spec.name() + " stopped spectating.");
                });
            } else {
                room.findPlayer(meta.playerId()).ifPresent(player -> {
                    player.setConnected(false);
                    room.addActivity("ROOM", player.getName() + " disconnected (waiting for reconnect).");
                });
            }
            broadcastRoom(room);
        });
    }

    public void broadcastRoom(Room room) {
        for (Player p : room.getPlayers()) {
            if (p.isBot()) continue;
            WebSocketSession ws = playerSessions.get(p.getId());
            if (ws != null && ws.isOpen()) {
                RoomStateView view = gameService.buildStateFor(room, p.getId());
                sendJson(ws, Map.of("type", "STATE", "state", view));
            }
        }
        for (Room.Spectator spec : room.getSpectators()) {
            WebSocketSession ws = playerSessions.get(spec.id());
            if (ws != null && ws.isOpen()) {
                RoomStateView view = gameService.buildStateFor(room, spec.id());
                sendJson(ws, Map.of("type", "STATE", "state", view));
            }
        }
    }

    private void cleanupExpiredRooms() {
        try {
            int expired = roomManager.expireAbandonedRooms(Duration.ofMinutes(30));
            if (expired > 0) {
                log.info("Expired {} abandoned room(s).", expired);
            }
        } catch (Exception e) {
            log.warn("Error expiring abandoned rooms", e);
        }
    }

    private void scheduleBotIfNeeded(Room room) {
        if (room.getPhase() != GamePhase.PLAYING) return;
        scheduler.schedule(() -> {
            if (roomManager.findRoom(room.getCode()).isEmpty()) return;
            if (gameService.runBotStep(room)) {
                broadcastRoom(room);
                scheduleBotIfNeeded(room);
            }
        }, 900, TimeUnit.MILLISECONDS);
    }

    private void checkTurnTimeouts() {
        Instant now = Instant.now();
        for (Room room : roomManager.getAllRooms()) {
            if (room.getPhase() != GamePhase.PLAYING || room.getTurnDeadline() == null) continue;
            if (now.isAfter(room.getTurnDeadline())) {
                try {
                    room.getLock().lock();
                    try {
                        if (room.getPhase() != GamePhase.PLAYING || room.getTurnDeadline() == null || !now.isAfter(room.getTurnDeadline())) {
                            continue;
                        }
                        if (room.getPendingSideShow() != null) {
                            gameService.respondSideShow(room, room.getPendingSideShow().targetId(), false);
                        } else if (room.getTurnIndex() >= 0 && room.getTurnIndex() < room.getPlayers().size()) {
                            Player timedOut = room.getPlayers().get(room.getTurnIndex());
                            room.addActivity("GAME", timedOut.getName() + " timed out and auto-packed.");
                            gameService.pack(room, timedOut.getId(), true);
                        }
                    } finally {
                        room.getLock().unlock();
                    }
                    broadcastRoom(room);
                    scheduleBotIfNeeded(room);
                } catch (Exception e) {
                    log.warn("Error handling turn timeout in room {}", room.getCode(), e);
                }
            }
        }
    }

    private void notifyAndKick(String playerId, String reason) {
        WebSocketSession ws = playerSessions.remove(playerId);
        if (ws != null && ws.isOpen()) {
            sessionMetas.remove(ws.getId());
            sendJson(ws, Map.of("type", "KICKED", "message", reason));
            try {
                ws.close(CloseStatus.NORMAL.withReason(reason));
            } catch (IOException ignored) {}
        }
    }

    private void sendErrorAndClose(WebSocketSession session, String msg) {
        sendJson(session, Map.of("type", "ERROR", "message", msg));
        try {
            session.close(CloseStatus.POLICY_VIOLATION.withReason(msg));
        } catch (IOException ignored) {}
    }

    private void sendJson(WebSocketSession session, Object payload) {
        if (!session.isOpen()) return;
        try {
            String json = objectMapper.writeValueAsString(payload);
            synchronized (session) {
                session.sendMessage(new TextMessage(json));
            }
        } catch (IOException e) {
            log.debug("Failed sending WS message to {}", session.getId(), e);
        }
    }
}
