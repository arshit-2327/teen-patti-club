package com.teenpatticlub.dto;

import com.teenpatticlub.engine.Card;
import com.teenpatticlub.engine.HandEvaluation;
import com.teenpatticlub.model.*;
import java.time.Instant;
import java.util.List;

public record RoomStateView(
        String code,
        String name,
        String hostId,
        String inviteToken, // STRICTLY null for non-hosts!
        RoomConfig config,
        GamePhase phase,
        boolean lobbyLocked,
        int roundNumber,
        long pot,
        long currentStake,
        String dealerId,
        String turnPlayerId,
        Instant turnDeadline,
        SideShowRequest pendingSideShow,
        String lastActionText,
        List<WinnerInfo> winners,
        List<PlayerView> players,
        List<LedgerEntry> ledger,
        List<ActivityLogEntry> activityLog,
        List<Room.RoundSummary> roundHistory,
        MyActionsView myActions,
        int spectatorCount,
        boolean spectator
) {
    public record PlayerView(
            String id,
            String name,
            String avatar,
            long tokens,
            long totalBuyIn,
            long netTokens,
            boolean bot,
            boolean connected,
            boolean ready,
            boolean inHand,
            boolean seen,
            boolean packed,
            long currentBet,
            int gamesPlayed,
            int wins,
            List<Card> cards,
            HandEvaluation handEval
    ) {}

    public record BetCostsView(
            long callAmount,
            Long raiseAmount
    ) {}

    public record MyActionsView(
            boolean isHost,
            boolean isTurn,
            boolean canSee,
            BetCostsView betCosts,
            boolean canSideShow,
            boolean canShow,
            boolean mustRespondSideShow,
            boolean canStartHand
    ) {}
}
