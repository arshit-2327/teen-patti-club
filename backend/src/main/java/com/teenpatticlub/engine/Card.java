package com.teenpatticlub.engine;

public record Card(int rank, Suit suit) {
    public Card {
        if (rank < 2 || rank > 14) {
            throw new IllegalArgumentException("Card rank must be between 2 and 14");
        }
        if (suit == null) {
            throw new IllegalArgumentException("Card suit must not be null");
        }
    }

    public String formattedRank() {
        return switch (rank) {
            case 14 -> "A";
            case 13 -> "K";
            case 12 -> "Q";
            case 11 -> "J";
            default -> String.valueOf(rank);
        };
    }

    public String display() {
        return formattedRank() + suit.getSymbol();
    }
}
