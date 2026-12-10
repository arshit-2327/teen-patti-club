package com.teenpatticlub.engine;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public final class HandEvaluator {
    private HandEvaluator() {}

    public static HandEvaluation evaluate(List<Card> cards) {
        if (cards == null || cards.size() != 3) {
            throw new IllegalArgumentException("Teen Patti hand must contain exactly 3 cards");
        }

        List<Card> sorted = new ArrayList<>(cards);
        sorted.sort(Comparator.comparingInt(Card::rank).reversed());

        int r0 = sorted.get(0).rank();
        int r1 = sorted.get(1).rank();
        int r2 = sorted.get(2).rank();

        boolean isFlush = sorted.get(0).suit() == sorted.get(1).suit()
                && sorted.get(1).suit() == sorted.get(2).suit();
        boolean isTrail = (r0 == r1) && (r1 == r2);

        int sequenceScore = 0;
        List<Card> sequenceOrdered = sorted;
        if (r0 == 14 && r1 == 13 && r2 == 12) {
            sequenceScore = 15; // A-K-Q highest sequence
        } else if (r0 == 14 && r1 == 3 && r2 == 2) {
            sequenceScore = 14; // A-2-3 second highest in Teen Patti
            sequenceOrdered = List.of(sorted.get(1), sorted.get(2), sorted.get(0)); // 3-2-A or A-2-3
        } else if (r0 - 1 == r1 && r1 - 1 == r2) {
            sequenceScore = r0;
        }
        boolean isSequence = sequenceScore > 0;

        if (isTrail) {
            return new HandEvaluation(
                    HandCategory.TRAIL.getRank(),
                    HandCategory.TRAIL.getDisplayName(),
                    List.of(r0),
                    "Trail of " + sorted.get(0).formattedRank() + "s",
                    "Three cards of the same rank (" + sorted.get(0).formattedRank() + "). Highest hand class in Teen Patti.",
                    List.copyOf(sorted)
            );
        }

        if (isFlush && isSequence) {
            String seqLabel = sorted.get(0).formattedRank() + "-" + sorted.get(1).formattedRank() + "-" + sorted.get(2).formattedRank();
            return new HandEvaluation(
                    HandCategory.PURE_SEQUENCE.getRank(),
                    HandCategory.PURE_SEQUENCE.getDisplayName(),
                    List.of(sequenceScore),
                    "Pure Sequence (" + seqLabel + ")",
                    "Three consecutive cards of the same suit.",
                    List.copyOf(sequenceOrdered)
            );
        }

        if (isSequence) {
            String seqLabel = sorted.get(0).formattedRank() + "-" + sorted.get(1).formattedRank() + "-" + sorted.get(2).formattedRank();
            return new HandEvaluation(
                    HandCategory.SEQUENCE.getRank(),
                    HandCategory.SEQUENCE.getDisplayName(),
                    List.of(sequenceScore),
                    "Sequence (" + seqLabel + ")",
                    "Three consecutive cards of mixed suits.",
                    List.copyOf(sequenceOrdered)
            );
        }

        if (isFlush) {
            return new HandEvaluation(
                    HandCategory.COLOR.getRank(),
                    HandCategory.COLOR.getDisplayName(),
                    List.of(r0, r1, r2),
                    "Color (" + sorted.get(0).formattedRank() + " High)",
                    "Three cards of the same suit, not in sequence.",
                    List.copyOf(sorted)
            );
        }

        if (r0 == r1 || r1 == r2) {
            int pairRank = r1;
            int kicker = (r0 == pairRank) ? r2 : r0;
            List<Card> pairOrdered = (r0 == r1)
                    ? List.of(sorted.get(0), sorted.get(1), sorted.get(2))
                    : List.of(sorted.get(1), sorted.get(2), sorted.get(0));
            return new HandEvaluation(
                    HandCategory.PAIR.getRank(),
                    HandCategory.PAIR.getDisplayName(),
                    List.of(pairRank, kicker),
                    "Pair of " + pairOrdered.get(0).formattedRank() + "s",
                    "Two cards of the same rank with a " + pairOrdered.get(2).formattedRank() + " kicker.",
                    pairOrdered
            );
        }

        return new HandEvaluation(
                HandCategory.HIGH_CARD.getRank(),
                HandCategory.HIGH_CARD.getDisplayName(),
                List.of(r0, r1, r2),
                "High Card " + sorted.get(0).formattedRank(),
                "No pair, flush, or sequence. Ranked by highest card (" + sorted.get(0).formattedRank() + ").",
                List.copyOf(sorted)
        );
    }

    public static int compare(HandEvaluation a, HandEvaluation b) {
        if (a.category() != b.category()) {
            return Integer.compare(a.category(), b.category());
        }
        int len = Math.max(a.tiebreakers().size(), b.tiebreakers().size());
        for (int i = 0; i < len; i++) {
            int va = i < a.tiebreakers().size() ? a.tiebreakers().get(i) : 0;
            int vb = i < b.tiebreakers().size() ? b.tiebreakers().get(i) : 0;
            if (va != vb) {
                return Integer.compare(va, vb);
            }
        }
        return 0;
    }
}
