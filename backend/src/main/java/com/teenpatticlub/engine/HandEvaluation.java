package com.teenpatticlub.engine;

import java.util.List;

public record HandEvaluation(
        int category,
        String categoryName,
        List<Integer> tiebreakers,
        String label,
        String explanation,
        List<Card> orderedCards
) {}
