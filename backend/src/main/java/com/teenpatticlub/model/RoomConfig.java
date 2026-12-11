package com.teenpatticlub.model;

public class RoomConfig {
    private int minPlayers = 2;
    private int maxPlayers = 6;
    private long startingTokens = 1000;
    private long bootAmount = 10;
    private long maxChaal = 1280;
    private long potLimit = 10240;
    private boolean allowSelfTopUp = true;
    private long selfTopUpLimit = 10000;
    private boolean botsEnabled = true;
    private boolean privateRoom = false;
    private int turnTimeoutSeconds = 35;

    public int getMinPlayers() { return minPlayers; }
    public void setMinPlayers(int minPlayers) { this.minPlayers = Math.max(2, Math.min(8, minPlayers)); }

    public int getMaxPlayers() { return maxPlayers; }
    public void setMaxPlayers(int maxPlayers) { this.maxPlayers = Math.max(2, Math.min(8, maxPlayers)); }

    public long getStartingTokens() { return startingTokens; }
    public void setStartingTokens(long startingTokens) { this.startingTokens = Math.max(100, Math.min(1_000_000, startingTokens)); }

    public long getBootAmount() { return bootAmount; }
    public void setBootAmount(long bootAmount) { this.bootAmount = Math.max(5, Math.min(10_000, bootAmount)); }

    public long getMaxChaal() { return maxChaal; }
    public void setMaxChaal(long maxChaal) { this.maxChaal = Math.max(40, Math.min(500_000, maxChaal)); }

    public long getPotLimit() { return potLimit; }
    public void setPotLimit(long potLimit) { this.potLimit = Math.max(200, Math.min(5_000_000, potLimit)); }

    public boolean isAllowSelfTopUp() { return allowSelfTopUp; }
    public void setAllowSelfTopUp(boolean allowSelfTopUp) { this.allowSelfTopUp = allowSelfTopUp; }

    public long getSelfTopUpLimit() { return selfTopUpLimit; }
    public void setSelfTopUpLimit(long selfTopUpLimit) { this.selfTopUpLimit = Math.max(500, Math.min(1_000_000, selfTopUpLimit)); }

    public boolean isBotsEnabled() { return botsEnabled; }
    public void setBotsEnabled(boolean botsEnabled) { this.botsEnabled = botsEnabled; }

    public boolean isPrivateRoom() { return privateRoom; }
    public void setPrivateRoom(boolean privateRoom) { this.privateRoom = privateRoom; }

    public int getTurnTimeoutSeconds() { return turnTimeoutSeconds; }
    public void setTurnTimeoutSeconds(int turnTimeoutSeconds) { this.turnTimeoutSeconds = Math.max(15, Math.min(120, turnTimeoutSeconds)); }
}
