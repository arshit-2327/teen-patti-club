package com.teenpatticlub.service;

import com.teenpatticlub.model.LedgerEntry;
import com.teenpatticlub.model.Player;
import com.teenpatticlub.model.Room;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class WalletService {

    public void recordInitialBuyIn(Room room, Player player) {
        room.addLedger(new LedgerEntry(
                UUID.randomUUID().toString(),
                Instant.now(),
                "BUYIN",
                player.getId(),
                player.getName(),
                player.getTokens(),
                "Initial friendly token stack"
        ));
    }

    public void topUpTokens(Room room, String requesterId, String targetPlayerId, long amount) {
        if (!room.getConfig().isAllowSelfTopUp()) {
            throw new IllegalStateException("Extra token top-up and grants are disabled for this table.");
        }
        if (amount <= 0 || amount > 100_000) {
            throw new IllegalArgumentException("Top-up amount must be between 1 and 100,000 tokens");
        }
        boolean isHost = requesterId.equals(room.getHostId());
        if (!isHost && (!room.getConfig().isAllowSelfTopUp() || !requesterId.equals(targetPlayerId))) {
            throw new SecurityException("Only the host can add tokens for other players");
        }

        Player target = room.findPlayer(targetPlayerId)
                .orElseThrow(() -> new IllegalArgumentException("Target player not found"));

        if (!isHost && target.getTotalBuyIn() + amount > room.getConfig().getSelfTopUpLimit() + room.getConfig().getStartingTokens()) {
            throw new IllegalArgumentException("Self top-up limit reached. Ask the host to grant more tokens.");
        }

        target.setTokens(target.getTokens() + amount);
        target.setTotalBuyIn(target.getTotalBuyIn() + amount);

        String type = requesterId.equals(targetPlayerId) ? "BUYIN" : "GRANT";
        String note = type.equals("BUYIN")
                ? "Added " + amount + " friendly tokens"
                : "Host granted " + amount + " tokens";

        room.addLedger(new LedgerEntry(
                UUID.randomUUID().toString(),
                Instant.now(),
                type,
                target.getId(),
                target.getName(),
                amount,
                note
        ));
        room.addActivity("WALLET", target.getName() + " received +" + amount + " tokens.");
        room.setLastActionText(target.getName() + " received +" + amount + " tokens.");
    }

    public void deduct(Room room, Player player, long amount, String type, String note) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Deduction must be positive");
        }
        if (player.getTokens() < amount) {
            throw new IllegalStateException("Not enough tokens (need " + amount + "). Top up your tokens or Pack.");
        }
        player.setTokens(player.getTokens() - amount);
        player.setCurrentBet(player.getCurrentBet() + amount);
        room.setPot(room.getPot() + amount);
        room.addLedger(new LedgerEntry(
                UUID.randomUUID().toString(),
                Instant.now(),
                type,
                player.getId(),
                player.getName(),
                -amount,
                note
        ));
    }

    public void creditWin(Room room, Player winner, long amount, String note) {
        if (amount <= 0) return;
        winner.setTokens(winner.getTokens() + amount);
        room.addLedger(new LedgerEntry(
                UUID.randomUUID().toString(),
                Instant.now(),
                "WIN",
                winner.getId(),
                winner.getName(),
                amount,
                note
        ));
    }
}
