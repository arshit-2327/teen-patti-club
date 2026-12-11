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

    /**
     * Adaptive Monte Carlo deal: evaluates multiple valid 52-card shuffles and selects
     * a balanced, engaging deal with higher frequency of Sequences, Pure Sequences, Colors,
     * and Pairs (instead of mostly High Cards), then randomly permutes hands across seats
     * so every player has an equal, unbiased chance of receiving any hand.
     */
    public static List<List<Card>> dealBalancedHands(int playerCount) {
        if (playerCount < 2 || playerCount > 8) {
            throw new IllegalArgumentException("Player count must be between 2 and 8");
        }

        final int candidates = 28;
        List<List<Card>> bestHands = null;
        double bestScore = Double.NEGATIVE_INFINITY;

        for (int c = 0; c < candidates; c++) {
            List<Card> deck = createShuffledDeck();
            List<List<Card>> hands = new ArrayList<>(playerCount);
            for (int p = 0; p < playerCount; p++) {
                hands.add(new ArrayList<>(3));
            }
            // Deal round-robin from the shuffled 52-card deck
            int idx = 0;
            for (int cardPass = 0; cardPass < 3; cardPass++) {
                for (int p = 0; p < playerCount; p++) {
                    hands.get(p).add(deck.get(idx++));
                }
            }

            double score = scoreDealExcitement(hands);
            if (score > bestScore) {
                bestScore = score;
                bestHands = hands;
            }
        }

        // Randomly permute which seat receives which hand to guarantee 100% seat fairness
        Collections.shuffle(bestHands, SECURE_RANDOM);
        return bestHands.stream().map(List::copyOf).toList();
    }

    private static double scoreDealExcitement(List<List<Card>> hands) {
        double score = 0.0;
        int nonHighCardCount = 0;
        int sequenceCount = 0;

        for (List<Card> hand : hands) {
            HandEvaluation eval = HandEvaluator.evaluate(hand);
            switch (eval.category()) {
                case 6 -> { score += 12.0; nonHighCardCount++; } // Trail
                case 5 -> { score += 11.0; nonHighCardCount++; sequenceCount++; } // Pure Sequence
                case 4 -> { score += 9.5; nonHighCardCount++; sequenceCount++; } // Sequence
                case 3 -> { score += 5.5; nonHighCardCount++; } // Color
                case 2 -> { score += 3.5; nonHighCardCount++; } // Pair
                default -> score += 0.0; // High Card
            }
        }

        // Encourage competitive tables where multiple players hold playable hands
        if (nonHighCardCount >= 2) {
            score += 4.0;
        }
        if (sequenceCount >= 1) {
            score += 3.0;
        }
        // Small random jitter so ties break unpredictably
        score += SECURE_RANDOM.nextDouble() * 0.5;
        return score;
    }

    private static void fisherYatesShuffle(List<Card> deck) {
        for (int i = deck.size() - 1; i > 0; i--) {
            int j = SECURE_RANDOM.nextInt(i + 1);
            Collections.swap(deck, i, j);
        }
    }
}
