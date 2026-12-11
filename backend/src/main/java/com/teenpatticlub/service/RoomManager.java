package com.teenpatticlub.service;

import com.teenpatticlub.dto.CreateRoomRequest;
import com.teenpatticlub.dto.JoinRoomRequest;
import com.teenpatticlub.dto.RoomCredentialsResponse;
import com.teenpatticlub.model.GamePhase;
import com.teenpatticlub.model.Player;
import com.teenpatticlub.model.Room;
import com.teenpatticlub.model.RoomConfig;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RoomManager {
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final List<String> BOT_NAMES = List.of(
            "Priya (Bot)", "Kabir (Bot)", "Riya (Bot)", "Vikram (Bot)", "Meera (Bot)", "Arjun (Bot)", "Neha (Bot)"
    );
    private static final SecureRandom RANDOM = new SecureRandom();

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<String, String> inviteIndex = new ConcurrentHashMap<>();
    private final WalletService walletService;

    public RoomManager(WalletService walletService) {
        this.walletService = walletService;
    }

    public RoomCredentialsResponse createRoom(CreateRoomRequest req) {
        String code = generateRoomCode();
        String inviteToken = generateSecureToken();
        String hostId = "p-" + UUID.randomUUID().toString().substring(0, 8);
        String sessionToken = generateSecureToken();

        RoomConfig config = new RoomConfig();
        if (req.minPlayers() != null) config.setMinPlayers(req.minPlayers());
        if (req.maxPlayers() != null) config.setMaxPlayers(req.maxPlayers());
        if (config.getMinPlayers() > config.getMaxPlayers()) {
            config.setMinPlayers(config.getMaxPlayers());
        }
        if (req.startingTokens() != null) config.setStartingTokens(req.startingTokens());
        if (req.bootAmount() != null) config.setBootAmount(req.bootAmount());
        if (req.maxChaal() != null) config.setMaxChaal(req.maxChaal());
        if (req.potLimit() != null) config.setPotLimit(req.potLimit());
        if (req.allowSelfTopUp() != null) config.setAllowSelfTopUp(req.allowSelfTopUp());
        if (req.botsEnabled() != null) config.setBotsEnabled(req.botsEnabled());
        if (req.privateRoom() != null) config.setPrivateRoom(req.privateRoom());

        String cleanRoomName = sanitize(req.roomName(), 32, "Friendly 3 Patti Table");
        String cleanPlayerName = sanitize(req.playerName(), 20, "Host");
        String avatar = sanitizeAvatar(req.avatar());

        Room room = new Room(code, cleanRoomName, inviteToken, hostId, config);
        Player host = new Player(hostId, sessionToken, cleanPlayerName, avatar, config.getStartingTokens(), false);
        host.setReady(true);
        room.getPlayers().add(host);
        walletService.recordInitialBuyIn(room, host);
        room.addActivity("ROOM", cleanPlayerName + " created table " + cleanRoomName + " (" + code + ").");
        room.setLastActionText(cleanPlayerName + " created the table. Waiting for friends...");

        rooms.put(code, room);
        inviteIndex.put(inviteToken, code);

        return new RoomCredentialsResponse(code, hostId, sessionToken, true, inviteToken);
    }

    public RoomCredentialsResponse joinRoom(JoinRoomRequest req) {
        Room room = resolveRoomForJoin(req);
        room.getLock().lock();
        try {
            if (Boolean.TRUE.equals(req.spectator())) {
                String cleanName = sanitize(req.playerName(), 20, "Spectator");
                String specId = "spec-" + UUID.randomUUID().toString().substring(0, 8);
                String sessionToken = generateSecureToken();
                room.getSpectators().add(new Room.Spectator(specId, sessionToken, cleanName));
                room.addActivity("ROOM", cleanName + " joined as a spectator.");
                return new RoomCredentialsResponse(room.getCode(), specId, sessionToken, false, null, true);
            }

            if (room.isLobbyLocked() && room.getPhase() == GamePhase.PLAYING) {
                throw new IllegalStateException("Match is currently in progress. Please wait for the next round.");
            }
            if (room.getPlayers().size() >= room.getConfig().getMaxPlayers()) {
                throw new IllegalStateException("Table is full (maximum " + room.getConfig().getMaxPlayers() + " players).");
            }

            String cleanName = sanitize(req.playerName(), 20, "Player");
            String avatar = sanitizeAvatar(req.avatar());
            String playerId = "p-" + UUID.randomUUID().toString().substring(0, 8);
            String sessionToken = generateSecureToken();

            Player player = new Player(playerId, sessionToken, cleanName, avatar, room.getConfig().getStartingTokens(), false);
            if (room.getPhase() == GamePhase.PLAYING) {
                player.setPacked(true);
                player.setInHand(false);
            }
            room.getPlayers().add(player);
            walletService.recordInitialBuyIn(room, player);
            room.addActivity("ROOM", cleanName + " joined the table.");
            room.setLastActionText(cleanName + " joined with " + player.getTokens() + " tokens.");

            return new RoomCredentialsResponse(room.getCode(), playerId, sessionToken, false, null);
        } finally {
            room.getLock().unlock();
        }
    }

    private Room resolveRoomForJoin(JoinRoomRequest req) {
        String token = req.inviteToken() != null ? req.inviteToken().trim() : "";
        String code = req.roomCode() != null ? req.roomCode().trim().toUpperCase(Locale.ROOT) : "";

        if (!token.isEmpty()) {
            String resolvedCode = inviteIndex.get(token);
            if (resolvedCode == null) {
                throw new IllegalArgumentException("Invalid or expired invitation link.");
            }
            Room room = rooms.get(resolvedCode);
            if (room == null) {
                throw new IllegalArgumentException("This table no longer exists.");
            }
            return room;
        }

        if (code.isEmpty()) {
            throw new IllegalArgumentException("Please enter a 6-character room code or use an invite link.");
        }
        Room room = rooms.get(code);
        if (room == null) {
            throw new IllegalArgumentException("Room \"" + code + "\" not found.");
        }
        if (room.getConfig().isPrivateRoom()) {
            throw new SecurityException("This table is private. You need the host's invitation link to join.");
        }
        return room;
    }

    public Room getRoomOrThrow(String code) {
        Room room = rooms.get(code.toUpperCase(Locale.ROOT));
        if (room == null) {
            throw new IllegalArgumentException("Room not found");
        }
        return room;
    }

    public Optional<Room> findRoom(String code) {
        return Optional.ofNullable(rooms.get(code.toUpperCase(Locale.ROOT)));
    }

    public Collection<Room> getAllRooms() {
        return rooms.values();
    }

    public void removePlayerPreGame(Room room, String requesterId, String targetPlayerId) {
        room.getLock().lock();
        try {
            if (!requesterId.equals(room.getHostId())) {
                throw new SecurityException("Only the host can remove players.");
            }
            if (requesterId.equals(targetPlayerId)) {
                throw new IllegalArgumentException("Host cannot remove themselves.");
            }
            if (room.getPhase() == GamePhase.PLAYING) {
                throw new IllegalStateException("Cannot remove players while a hand is in progress.");
            }

            Player target = room.findPlayer(targetPlayerId)
                    .orElseThrow(() -> new IllegalArgumentException("Player not found."));

            room.getPlayers().remove(target);
            room.getRemovedPlayerIds().add(target.getId());
            room.getRemovedSessionTokens().add(target.getSessionToken());
            room.addActivity("SECURITY", "Host removed " + target.getName() + " from the table.");
            room.setLastActionText(target.getName() + " was removed by the host.");
        } finally {
            room.getLock().unlock();
        }
    }

    public void addBot(Room room, String requesterId) {
        room.getLock().lock();
        try {
            if (!requesterId.equals(room.getHostId())) {
                throw new SecurityException("Only the host can add practice bots.");
            }
            if (!room.getConfig().isBotsEnabled()) {
                throw new IllegalStateException("Practice bots are disabled for this table.");
            }
            if (room.getPhase() == GamePhase.PLAYING) {
                throw new IllegalStateException("Wait until the current hand finishes to add a bot.");
            }
            if (room.getPlayers().size() >= room.getConfig().getMaxPlayers()) {
                throw new IllegalStateException("Table is full.");
            }

            Set<String> used = new HashSet<>();
            room.getPlayers().forEach(p -> used.add(p.getName()));
            String botName = BOT_NAMES.stream().filter(n -> !used.contains(n)).findFirst()
                    .orElse("Bot " + (room.getPlayers().size() + 1));

            String botId = "bot-" + UUID.randomUUID().toString().substring(0, 6);
            Player bot = new Player(botId, "bot-" + botId, botName, "🤖", room.getConfig().getStartingTokens(), true);
            room.getPlayers().add(bot);
            walletService.recordInitialBuyIn(room, bot);
            room.addActivity("ROOM", botName + " joined as a practice bot.");
            room.setLastActionText(botName + " joined the table.");
        } finally {
            room.getLock().unlock();
        }
    }

    public void toggleReady(Room room, String playerId) {
        room.getLock().lock();
        try {
            if (room.getPhase() == GamePhase.PLAYING) return;
            Player p = room.findPlayer(playerId)
                    .orElseThrow(() -> new IllegalArgumentException("Player not found"));
            p.setReady(!p.isReady());
            room.addActivity("ROOM", p.getName() + (p.isReady() ? " is ready." : " is not ready."));
        } finally {
            room.getLock().unlock();
        }
    }

    public void updateConfig(Room room, String requesterId, RoomConfig incoming) {
        room.getLock().lock();
        try {
            if (!requesterId.equals(room.getHostId())) {
                throw new SecurityException("Only the host can change table settings.");
            }
            if (room.isLobbyLocked() || room.getPhase() == GamePhase.PLAYING) {
                throw new IllegalStateException("Table settings are locked once the match has started.");
            }
            RoomConfig cfg = room.getConfig();
            cfg.setMinPlayers(incoming.getMinPlayers());
            cfg.setMaxPlayers(Math.max(cfg.getMinPlayers(), incoming.getMaxPlayers()));
            cfg.setBootAmount(incoming.getBootAmount());
            cfg.setMaxChaal(incoming.getMaxChaal());
            cfg.setPotLimit(incoming.getPotLimit());
            cfg.setAllowSelfTopUp(incoming.isAllowSelfTopUp());
            cfg.setBotsEnabled(incoming.isBotsEnabled());
            cfg.setPrivateRoom(incoming.isPrivateRoom());
            room.addActivity("ROOM", "Host updated table settings.");
        } finally {
            room.getLock().unlock();
        }
    }

    public void leaveRoom(Room room, String playerId) {
        room.getLock().lock();
        try {
            Optional<Room.Spectator> specOpt = room.findSpectator(playerId);
            if (specOpt.isPresent()) {
                room.getSpectators().remove(specOpt.get());
                room.addActivity("ROOM", specOpt.get().name() + " stopped spectating.");
                return;
            }

            Optional<Player> opt = room.findPlayer(playerId);
            if (opt.isEmpty()) return;
            Player p = opt.get();
            room.getPlayers().remove(p);
            room.addActivity("ROOM", p.getName() + " left the table.");
            room.setLastActionText(p.getName() + " left the table.");

            if (room.getHostId().equals(playerId) && !room.getPlayers().isEmpty()) {
                Player nextHost = room.getPlayers().stream().filter(pl -> !pl.isBot()).findFirst()
                        .orElse(room.getPlayers().get(0));
                room.setHostId(nextHost.getId());
                room.addActivity("ROOM", nextHost.getName() + " is now the table host.");
            }

            boolean anyHumans = room.getPlayers().stream().anyMatch(pl -> !pl.isBot());
            if (!anyHumans) {
                rooms.remove(room.getCode());
                inviteIndex.remove(room.getInviteToken());
            }
        } finally {
            room.getLock().unlock();
        }
    }

    public int expireAbandonedRooms(Duration maxIdle) {
        Instant cutoff = Instant.now().minus(maxIdle);
        int removed = 0;
        for (Room room : List.copyOf(rooms.values())) {
            boolean anyConnectedHuman = room.getPlayers().stream()
                    .anyMatch(p -> !p.isBot() && p.isConnected());
            if (!anyConnectedHuman && room.getSpectators().isEmpty()
                    && room.getLastActivityAt().isBefore(cutoff)) {
                if (rooms.remove(room.getCode(), room)) {
                    inviteIndex.remove(room.getInviteToken());
                    removed++;
                }
            }
        }
        return removed;
    }

    private String generateRoomCode() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder(6);
            for (int i = 0; i < 6; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!rooms.containsKey(code)) return code;
        }
        throw new IllegalStateException("Failed to generate unique room code");
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[18];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sanitize(String input, int maxLen, String fallback) {
        if (input == null) return fallback;
        String cleaned = input.replaceAll("[<>\"'&]", "").trim();
        if (cleaned.isEmpty()) return fallback;
        return cleaned.length() > maxLen ? cleaned.substring(0, maxLen) : cleaned;
    }

    private String sanitizeAvatar(String avatar) {
        if (avatar == null || avatar.isBlank()) return "♠";
        String trimmed = avatar.trim();
        return trimmed.length() > 4 ? trimmed.substring(0, 4) : trimmed;
    }
}
