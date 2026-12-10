package com.teenpatticlub.engine;

public enum Suit {
    S("♠"),
    H("♥"),
    D("♦"),
    C("♣");

    private final String symbol;

    Suit(String symbol) {
        this.symbol = symbol;
    }

    public String getSymbol() {
        return symbol;
    }
}
