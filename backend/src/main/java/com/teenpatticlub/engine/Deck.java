package com.teenpatticlub.engine;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public final class Deck {
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private Deck() {}

    public static List<Card> createShuffledDeck() {
        List<Card> deck = new ArrayList<>(52);
        for (Suit suit : Suit.values()) {
            for (int rank = 2; rank <= 14; rank++) {
                deck.add(new Card(rank, suit));
            }
        }
        // Multi-pass Fisher-Yates shuffle + random cut with SecureRandom for unbiased distribution
        for (int pass = 0; pass < 3; pass++) {
            fisherYatesShuffle(deck);
        }
        int cutIndex = 1 + SECURE_RANDOM.nextInt(deck.size() - 1);
        Collections.rotate(deck, cutIndex);
        fisherYatesShuffle(deck);
        return deck;
    }

    private static void fisherYatesShuffle(List<Card> deck) {
        for (int i = deck.size() - 1; i > 0; i--) {
            int j = SECURE_RANDOM.nextInt(i + 1);
            Collections.swap(deck, i, j);
        }
    }
}
