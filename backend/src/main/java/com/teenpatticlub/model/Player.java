package com.teenpatticlub.model;

import com.teenpatticlub.engine.Card;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public class Player {
    private final String id;
    private final String sessionToken;
    private String name;
    private String avatar;
    private long tokens;
    private long totalBuyIn;
    private final boolean bot;
    private boolean connected = true;
    private Instant disconnectedAt;
    private boolean ready = false;
    private boolean inHand = false;
    private boolean packed = false;
    private boolean seen = false;
    private long currentBet = 0;
    private int gamesPlayed = 0;
    private int wins = 0;
    private List<Card> cards = new ArrayList<>();

    public Player(String id, String sessionToken, String name, String avatar, long startingTokens, boolean bot) {
        this.id = id;
        this.sessionToken = sessionToken;
        this.name = name;
        this.avatar = avatar;
        this.tokens = startingTokens;
        this.totalBuyIn = startingTokens;
        this.bot = bot;
        this.ready = bot;
    }

    public String getId() { return id; }
    public String getSessionToken() { return sessionToken; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }
    public long getTokens() { return tokens; }
    public void setTokens(long tokens) { this.tokens = tokens; }
    public long getTotalBuyIn() { return totalBuyIn; }
    public void setTotalBuyIn(long totalBuyIn) { this.totalBuyIn = totalBuyIn; }
    public boolean isBot() { return bot; }
    public boolean isConnected() { return connected; }
    public void setConnected(boolean connected) {
        this.connected = connected;
        this.disconnectedAt = connected ? null : Instant.now();
    }
    public Instant getDisconnectedAt() { return disconnectedAt; }
    public boolean isReady() { return ready; }
    public void setReady(boolean ready) { this.ready = ready; }
    public boolean isInHand() { return inHand; }
    public void setInHand(boolean inHand) { this.inHand = inHand; }
    public boolean isPacked() { return packed; }
    public void setPacked(boolean packed) { this.packed = packed; }
    public boolean isSeen() { return seen; }
    public void setSeen(boolean seen) { this.seen = seen; }
    public long getCurrentBet() { return currentBet; }
    public void setCurrentBet(long currentBet) { this.currentBet = currentBet; }
    public int getGamesPlayed() { return gamesPlayed; }
    public void incrementGamesPlayed() { this.gamesPlayed++; }
    public int getWins() { return wins; }
    public void incrementWins() { this.wins++; }
    public List<Card> getCards() { return cards; }
    public void setCards(List<Card> cards) { this.cards = cards; }
}
