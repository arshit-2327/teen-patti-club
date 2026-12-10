package com.teenpatticlub.engine;

public enum HandCategory {
    HIGH_CARD(1, "High Card"),
    PAIR(2, "Pair"),
    COLOR(3, "Color"),
    SEQUENCE(4, "Sequence"),
    PURE_SEQUENCE(5, "Pure Sequence"),
    TRAIL(6, "Trail");

    private final int rank;
    private final String displayName;

    HandCategory(int rank, String displayName) {
        this.rank = rank;
        this.displayName = displayName;
    }

    public int getRank() {
        return rank;
    }

    public String getDisplayName() {
        return displayName;
    }
}
