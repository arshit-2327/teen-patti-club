package com.teenpatticlub.model;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.locks.ReentrantLock;

public class Room {
    private final ReentrantLock lock = new ReentrantLock();
    private final String code;
    private final String name;
    private final String inviteToken;
    private String hostId;
    private final RoomConfig config;

    private final List<Player> players = new CopyOnWriteArrayList<>();
    private final List<Spectator> spectators = new CopyOnWriteArrayList<>();
    private Instant lastActivityAt = Instant.now();
    private final Set<String> removedPlayerIds = Collections.synchronizedSet(new HashSet<>());
    private final Set<String> removedSessionTokens = Collections.synchronizedSet(new HashSet<>());
    private final Set<String> processedActionKeys = Collections.synchronizedSet(new HashSet<>());

    private final List<LedgerEntry> ledger = new ArrayList<>();
    private final List<ActivityLogEntry> activityLog = new ArrayList<>();
    private final List<RoundSummary> roundHistory = new ArrayList<>();

    private GamePhase phase = GamePhase.WAITING;
    private boolean lobbyLocked = false;
    private long pot = 0;
    private long currentStake;
    private int dealerIndex = -1;
    private int turnIndex = -1;
    private Instant turnDeadline;
    private int roundNumber = 0;
    private SideShowRequest pendingSideShow;
    private String lastActionText = "Waiting for players to join the table...";
    private List<WinnerInfo> winners = new ArrayList<>();

    public record Spectator(String id, String sessionToken, String name) {}

    public record RoundSummary(
            int roundNumber,
            Instant completedAt,
            long totalPot,
            List<String> winnerNames,
            String winningHand
    ) {}

    public Room(String code, String name, String inviteToken, String hostId, RoomConfig config) {
        this.code = code;
        this.name = name;
        this.inviteToken = inviteToken;
        this.hostId = hostId;
        this.config = config;
        this.currentStake = config.getBootAmount();
    }

    public ReentrantLock getLock() { return lock; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getInviteToken() { return inviteToken; }
    public String getHostId() { return hostId; }
    public void setHostId(String hostId) { this.hostId = hostId; }
    public RoomConfig getConfig() { return config; }
    public List<Player> getPlayers() { return players; }
    public List<Spectator> getSpectators() { return spectators; }
    public Instant getLastActivityAt() { return lastActivityAt; }
    public void touch() { this.lastActivityAt = Instant.now(); }
    public Set<String> getRemovedPlayerIds() { return removedPlayerIds; }
    public Set<String> getRemovedSessionTokens() { return removedSessionTokens; }
    public Set<String> getProcessedActionKeys() { return processedActionKeys; }
    public List<LedgerEntry> getLedger() { return ledger; }
    public List<ActivityLogEntry> getActivityLog() { return activityLog; }
    public List<RoundSummary> getRoundHistory() { return roundHistory; }
    public GamePhase getPhase() { return phase; }
    public void setPhase(GamePhase phase) { this.phase = phase; }
    public boolean isLobbyLocked() { return lobbyLocked; }
    public void setLobbyLocked(boolean lobbyLocked) { this.lobbyLocked = lobbyLocked; }
    public long getPot() { return pot; }
    public void setPot(long pot) { this.pot = pot; }
    public long getCurrentStake() { return currentStake; }
    public void setCurrentStake(long currentStake) { this.currentStake = currentStake; }
    public int getDealerIndex() { return dealerIndex; }
    public void setDealerIndex(int dealerIndex) { this.dealerIndex = dealerIndex; }
    public int getTurnIndex() { return turnIndex; }
    public void setTurnIndex(int turnIndex) { this.turnIndex = turnIndex; }
    public Instant getTurnDeadline() { return turnDeadline; }
    public void setTurnDeadline(Instant turnDeadline) { this.turnDeadline = turnDeadline; }
    public int getRoundNumber() { return roundNumber; }
    public void setRoundNumber(int roundNumber) { this.roundNumber = roundNumber; }
    public SideShowRequest getPendingSideShow() { return pendingSideShow; }
    public void setPendingSideShow(SideShowRequest pendingSideShow) { this.pendingSideShow = pendingSideShow; }
    public String getLastActionText() { return lastActionText; }
    public void setLastActionText(String lastActionText) { this.lastActionText = lastActionText; }
    public List<WinnerInfo> getWinners() { return winners; }
    public void setWinners(List<WinnerInfo> winners) { this.winners = winners; }

    public Optional<Player> findPlayer(String playerId) {
        return players.stream().filter(p -> p.getId().equals(playerId)).findFirst();
    }

    public Optional<Player> findPlayerBySessionToken(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        return players.stream().filter(p -> token.equals(p.getSessionToken())).findFirst();
    }

    public Optional<Spectator> findSpectator(String spectatorId) {
        return spectators.stream().filter(s -> s.id().equals(spectatorId)).findFirst();
    }

    public Optional<Spectator> findSpectatorBySessionToken(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        return spectators.stream().filter(s -> token.equals(s.sessionToken())).findFirst();
    }

    public List<Player> getActivePlayers() {
        return players.stream().filter(p -> p.isInHand() && !p.isPacked()).toList();
    }

    public void addLedger(LedgerEntry entry) {
        ledger.add(0, entry);
        if (ledger.size() > 150) {
            ledger.subList(150, ledger.size()).clear();
        }
    }

    public void addActivity(String category, String message) {
        touch();
        activityLog.add(0, new ActivityLogEntry(
                UUID.randomUUID().toString(),
                Instant.now(),
                category,
                message
        ));
        if (activityLog.size() > 80) {
            activityLog.subList(80, activityLog.size()).clear();
        }
    }

    public void addRoundSummary(long totalPot, List<WinnerInfo> roundWinners) {
        List<String> names = roundWinners.stream().map(WinnerInfo::playerName).toList();
        String handLabel = roundWinners.isEmpty() || roundWinners.get(0).hand() == null
                ? "Won by Fold"
                : roundWinners.get(0).hand().label();
        roundHistory.add(0, new RoundSummary(roundNumber, Instant.now(), totalPot, names, handLabel));
        if (roundHistory.size() > 30) {
            roundHistory.subList(30, roundHistory.size()).clear();
        }
    }
}
