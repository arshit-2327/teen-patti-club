package com.teenpatticlub.service;

import com.teenpatticlub.dto.RoomStateView;
import com.teenpatticlub.engine.Card;
import com.teenpatticlub.engine.Deck;
import com.teenpatticlub.engine.HandEvaluation;
import com.teenpatticlub.engine.HandEvaluator;
import com.teenpatticlub.model.*;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Service
public class GameService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final WalletService walletService;

    public GameService(WalletService walletService) {
        this.walletService = walletService;
    }

    public boolean markActionProcessed(Room room, String actionId) {
        if (actionId == null || actionId.isBlank()) return true;
        return room.getProcessedActionKeys().add(actionId);
    }

    public void startHand(Room room, String requesterId) {
        room.getLock().lock();
        try {
            if (!requesterId.equals(room.getHostId()) && room.getPhase() == GamePhase.WAITING) {
                throw new SecurityException("Only the host can start the match.");
            }
            if (room.getPhase() == GamePhase.PLAYING) {
                throw new IllegalStateException("A hand is already in progress.");
            }
            if (room.getPlayers().size() < room.getConfig().getMinPlayers()) {
                throw new IllegalStateException("Need at least " + room.getConfig().getMinPlayers() + " players to start.");
            }

            long boot = room.getConfig().getBootAmount();
            List<Player> eligible = room.getPlayers().stream()
                    .filter(p -> p.getTokens() >= boot)
                    .toList();
            if (eligible.size() < 2) {
                throw new IllegalStateException("Need at least 2 players with " + boot + "+ tokens to deal.");
            }

            room.setLobbyLocked(true);
            room.setRoundNumber(room.getRoundNumber() + 1);
            room.setPot(0);
            room.setCurrentStake(boot);
            room.setPendingSideShow(null);
            room.setWinners(new ArrayList<>());

            List<Card> deck = Deck.createShuffledDeck();
            List<Player> players = room.getPlayers();
            Map<String, List<Card>> dealtHands = new HashMap<>();

            for (Player p : players) {
                if (p.getTokens() >= boot) {
                    p.setInHand(true);
                    p.setPacked(false);
                    p.setSeen(false);
                    p.setCurrentBet(0);
                    p.incrementGamesPlayed();
                    dealtHands.put(p.getId(), new ArrayList<>(3));
                    walletService.deduct(room, p, boot, "BOOT", "Round #" + room.getRoundNumber() + " boot");
                } else {
                    p.setInHand(false);
                    p.setPacked(true);
                    p.setSeen(false);
                    p.setCurrentBet(0);
                    p.setCards(List.of());
                }
            }

            room.setPhase(GamePhase.PLAYING);
            int nextDealer = getNextActiveIndex(room, room.getDealerIndex());
            room.setDealerIndex(nextDealer);

            // Deal round-robin (1 card per player per pass, 3 passes) starting after the dealer
            int deckIdx = 0;
            for (int cardPass = 0; cardPass < 3; cardPass++) {
                for (int offset = 1; offset <= players.size(); offset++) {
                    Player p = players.get((nextDealer + offset) % players.size());
                    List<Card> hand = dealtHands.get(p.getId());
                    if (hand != null) {
                        hand.add(deck.get(deckIdx++));
                    }
                }
            }
            for (Player p : players) {
                List<Card> hand = dealtHands.get(p.getId());
                if (hand != null) {
                    p.setCards(List.copyOf(hand));
                }
            }

            int firstTurn = getNextActiveIndex(room, nextDealer);
            room.setTurnIndex(firstTurn);
            resetTurnDeadline(room);

            Player turnPlayer = room.getPlayers().get(firstTurn);
            String msg = "Round #" + room.getRoundNumber() + " started! Boot " + boot + " collected. " + turnPlayer.getName() + "'s turn.";
            room.setLastActionText(msg);
            room.addActivity("GAME", msg);
        } finally {
            room.getLock().unlock();
        }
    }

    public void seeCards(Room room, String playerId) {
        room.getLock().lock();
        try {
            if (room.getPhase() != GamePhase.PLAYING) {
                throw new IllegalStateException("No active hand.");
            }
            Player player = room.findPlayer(playerId)
                    .orElseThrow(() -> new IllegalArgumentException("Player not found."));
            if (!player.isInHand() || player.isPacked()) {
                throw new IllegalStateException("You are not active in this hand.");
            }
            if (!player.isSeen()) {
                player.setSeen(true);
                room.setLastActionText(player.getName() + " saw their cards.");
                room.addActivity("GAME", player.getName() + " switched to Seen.");
            }
        } finally {
            room.getLock().unlock();
        }
    }

    public RoomStateView.BetCostsView getBetCosts(Room room, Player player) {
        long base = player.isSeen() ? room.getCurrentStake() * 2 : room.getCurrentStake();
        long raise = base * 2;
        long maxForPlayer = player.isSeen()
                ? room.getConfig().getMaxChaal()
                : Math.max(room.getConfig().getBootAmount(), room.getConfig().getMaxChaal() / 2);
        long callAmount = Math.min(base, maxForPlayer);
        Long raiseAmount = raise <= maxForPlayer ? raise : null;
        return new RoomStateView.BetCostsView(callAmount, raiseAmount);
    }

    public void bet(Room room, String playerId, boolean isRaise) {
        room.getLock().lock();
        try {
            Player player = requireTurn(room, playerId);
            RoomStateView.BetCostsView costs = getBetCosts(room, player);
            Long amount = isRaise ? costs.raiseAmount() : Long.valueOf(costs.callAmount());
            if (amount == null) {
                throw new IllegalStateException("Maximum chaal limit reached.");
            }

            String actionWord = player.isSeen()
                    ? (isRaise ? "raised Chaal" : "played Chaal")
                    : (isRaise ? "raised Blind" : "played Blind");

            walletService.deduct(room, player, amount, "BET", actionWord + " (" + amount + ")");

            if (isRaise) {
                room.setCurrentStake(room.getCurrentStake() * 2);
            }

            String msg = player.getName() + " " + actionWord + " " + amount + " tokens.";
            room.setLastActionText(msg);
            room.addActivity("GAME", msg);

            if (room.getPot() >= room.getConfig().getPotLimit()) {
                room.setLastActionText("Pot limit (" + room.getConfig().getPotLimit() + ") reached! Auto-Showdown!");
                resolveShowdown(room, null);
                return;
            }

            advanceTurn(room);
        } finally {
            room.getLock().unlock();
        }
    }

    public void pack(Room room, String playerId, boolean force) {
        room.getLock().lock();
        try {
            if (room.getPhase() != GamePhase.PLAYING) {
                throw new IllegalStateException("No active hand.");
            }
            Player player = force
                    ? room.findPlayer(playerId).orElse(null)
                    : requireTurn(room, playerId);
            if (player == null || player.isPacked()) return;

            player.setPacked(true);
            List<Player> active = room.getActivePlayers();

            if (active.size() == 1) {
                Player winner = active.get(0);
                winner.incrementWins();
                long pot = room.getPot();
                walletService.creditWin(room, winner, pot, "Won pot by fold (Round #" + room.getRoundNumber() + ")");
                List<WinnerInfo> winnerList = List.of(new WinnerInfo(winner.getId(), winner.getName(), pot, null));
                room.setWinners(winnerList);
                room.setPhase(GamePhase.SHOWDOWN);
                room.setPendingSideShow(null);
                room.setTurnDeadline(null);
                room.addRoundSummary(pot, winnerList);

                String msg = player.getName() + " packed. " + winner.getName() + " wins " + pot + " tokens!";
                room.setLastActionText(msg);
                room.addActivity("GAME", msg);
                return;
            }

            String msg = player.getName() + " packed.";
            room.setLastActionText(msg);
            room.addActivity("GAME", msg);

            if (room.getTurnIndex() >= 0 && room.getTurnIndex() < room.getPlayers().size()
                    && room.getPlayers().get(room.getTurnIndex()).getId().equals(playerId)) {
                advanceTurn(room);
            }
        } finally {
            room.getLock().unlock();
        }
    }

    public boolean canRequestSideShow(Room room, String playerId) {
        if (room.getPhase() != GamePhase.PLAYING || room.getPendingSideShow() != null) return false;
        if (room.getTurnIndex() < 0 || room.getTurnIndex() >= room.getPlayers().size()) return false;
        Player current = room.getPlayers().get(room.getTurnIndex());
        if (!current.getId().equals(playerId) || !current.isSeen()) return false;
        if (room.getActivePlayers().size() <= 2) return false;
        int prevIdx = getPreviousActiveIndex(room, room.getTurnIndex());
        if (prevIdx < 0) return false;
        Player prev = room.getPlayers().get(prevIdx);
        return prev.isSeen() && !prev.getId().equals(playerId);
    }

    public void requestSideShow(Room room, String playerId) {
        room.getLock().lock();
        try {
            Player player = requireTurn(room, playerId);
            if (!canRequestSideShow(room, playerId)) {
                throw new IllegalStateException("Side Show is not available right now.");
            }
            RoomStateView.BetCostsView costs = getBetCosts(room, player);
            walletService.deduct(room, player, costs.callAmount(), "BET", "Side Show fee (" + costs.callAmount() + ")");

            int prevIdx = getPreviousActiveIndex(room, room.getTurnIndex());
            Player target = room.getPlayers().get(prevIdx);

            // Mandatory Side Show: immediately compare hands without asking target to accept/decline
            HandEvaluation handReq = HandEvaluator.evaluate(player.getCards());
            HandEvaluation handTgt = HandEvaluator.evaluate(target.getCards());
            int cmp = HandEvaluator.compare(handReq, handTgt);

            if (cmp > 0) {
                target.setPacked(true);
                String msg = "Side Show: " + player.getName() + " beat " + target.getName() + "! " + target.getName() + " packed.";
                room.setLastActionText(msg);
                room.addActivity("GAME", msg);
            } else {
                player.setPacked(true);
                String msg = "Side Show: " + target.getName() + " beat " + player.getName() + "! " + player.getName() + " packed.";
                room.setLastActionText(msg);
                room.addActivity("GAME", msg);
            }
            advanceTurn(room);
        } finally {
            room.getLock().unlock();
        }
    }

    public void respondSideShow(Room room, String targetId, boolean accept) {
        room.getLock().lock();
        try {
            SideShowRequest req = room.getPendingSideShow();
            if (req == null || !req.targetId().equals(targetId)) {
                throw new IllegalStateException("No pending Side Show for you.");
            }
            Player requester = room.findPlayer(req.requesterId()).orElse(null);
            Player target = room.findPlayer(targetId).orElse(null);
            room.setPendingSideShow(null);

            if (!accept || requester == null || target == null) {
                String msg = (target != null ? target.getName() : "Player") + " declined the Side Show.";
                room.setLastActionText(msg);
                room.addActivity("GAME", msg);
                advanceTurn(room);
                return;
            }

            HandEvaluation handReq = HandEvaluator.evaluate(requester.getCards());
            HandEvaluation handTgt = HandEvaluator.evaluate(target.getCards());
            int cmp = HandEvaluator.compare(handReq, handTgt);

            if (cmp > 0) {
                target.setPacked(true);
                String msg = "Side Show: " + requester.getName() + " beat " + target.getName() + "! " + target.getName() + " packed.";
                room.setLastActionText(msg);
                room.addActivity("GAME", msg);
            } else {
                requester.setPacked(true);
                String msg = "Side Show: " + target.getName() + " beat " + requester.getName() + "! " + requester.getName() + " packed.";
                room.setLastActionText(msg);
                room.addActivity("GAME", msg);
            }
            advanceTurn(room);
        } finally {
            room.getLock().unlock();
        }
    }

    public boolean canCallShow(Room room, String playerId) {
        if (room.getPhase() != GamePhase.PLAYING || room.getPendingSideShow() != null) return false;
        if (room.getTurnIndex() < 0 || room.getTurnIndex() >= room.getPlayers().size()) return false;
        Player current = room.getPlayers().get(room.getTurnIndex());
        return current.getId().equals(playerId) && room.getActivePlayers().size() == 2;
    }

    public void callShow(Room room, String playerId) {
        room.getLock().lock();
        try {
            Player player = requireTurn(room, playerId);
            if (!canCallShow(room, playerId)) {
                throw new IllegalStateException("Show is only available when 2 active players remain.");
            }
            RoomStateView.BetCostsView costs = getBetCosts(room, player);
            walletService.deduct(room, player, costs.callAmount(), "BET", "Show fee (" + costs.callAmount() + ")");
            resolveShowdown(room, player.getName());
        } finally {
            room.getLock().unlock();
        }
    }

    private void resolveShowdown(Room room, String callerName) {
        List<Player> active = room.getActivePlayers();
        record EvaluatedPlayer(Player player, HandEvaluation hand) {}

        List<EvaluatedPlayer> evaluated = active.stream()
                .map(p -> new EvaluatedPlayer(p, HandEvaluator.evaluate(p.getCards())))
                .sorted((a, b) -> HandEvaluator.compare(b.hand(), a.hand()))
                .toList();

        HandEvaluation best = evaluated.get(0).hand();
        List<EvaluatedPlayer> winningEntries = evaluated.stream()
                .filter(e -> HandEvaluator.compare(e.hand(), best) == 0)
                .toList();

        long totalPot = room.getPot();
        long share = totalPot / winningEntries.size();
        long remainder = totalPot - (share * winningEntries.size());

        List<WinnerInfo> winnerInfos = new ArrayList<>();
        for (EvaluatedPlayer entry : winningEntries) {
            long bonus = remainder > 0 ? 1 : 0;
            if (remainder > 0) remainder--;
            long wonAmount = share + bonus;
            entry.player().incrementWins();
            walletService.creditWin(room, entry.player(), wonAmount,
                    "Won showdown with " + entry.hand().label() + " (Round #" + room.getRoundNumber() + ")");
            winnerInfos.add(new WinnerInfo(entry.player().getId(), entry.player().getName(), wonAmount, entry.hand()));
        }

        room.setWinners(winnerInfos);
        room.setPhase(GamePhase.SHOWDOWN);
        room.setPendingSideShow(null);
        room.setTurnDeadline(null);
        room.addRoundSummary(totalPot, winnerInfos);

        String prefix = callerName != null ? callerName + " called Show! " : "";
        String names = String.join(" & ", winnerInfos.stream()
                .map(w -> w.playerName() + " (" + w.hand().label() + ")")
                .toList());
        String msg = prefix + names + " won " + totalPot + " tokens!";
        room.setLastActionText(msg);
        room.addActivity("GAME", msg);
    }

    public boolean runBotStep(Room room) {
        room.getLock().lock();
        try {
            if (room.getPhase() != GamePhase.PLAYING) return false;

            if (room.getPendingSideShow() != null) {
                Player target = room.findPlayer(room.getPendingSideShow().targetId()).orElse(null);
                if (target != null && target.isBot()) {
                    HandEvaluation hand = HandEvaluator.evaluate(target.getCards());
                    boolean accept = hand.category() >= 2 || RANDOM.nextInt(10) < 6;
                    respondSideShow(room, target.getId(), accept);
                    return true;
                }
                return false;
            }

            if (room.getTurnIndex() < 0 || room.getTurnIndex() >= room.getPlayers().size()) return false;
            Player bot = room.getPlayers().get(room.getTurnIndex());
            if (!bot.isBot()) return false;

            RoomStateView.BetCostsView costs = getBetCosts(room, bot);
            if (bot.getTokens() < costs.callAmount()) {
                if (room.getConfig().isAllowSelfTopUp()) {
                    walletService.topUpTokens(room, room.getHostId(), bot.getId(), room.getConfig().getStartingTokens());
                } else {
                    pack(room, bot.getId(), false);
                    return true;
                }
            }

            if (!bot.isSeen() && RANDOM.nextInt(10) < 4 && room.getCurrentStake() <= room.getConfig().getBootAmount() * 4) {
                boolean raise = costs.raiseAmount() != null && RANDOM.nextInt(10) < 2 && bot.getTokens() >= costs.raiseAmount();
                bet(room, bot.getId(), raise);
            } else {
                if (!bot.isSeen()) {
                    seeCards(room, bot.getId());
                }
                HandEvaluation hand = HandEvaluator.evaluate(bot.getCards());
                RoomStateView.BetCostsView updated = getBetCosts(room, bot);
                int activeCount = room.getActivePlayers().size();

                if (activeCount == 2 && hand.category() >= 2 && RANDOM.nextInt(10) < 4 && bot.getTokens() >= updated.callAmount()) {
                    callShow(room, bot.getId());
                } else if (hand.category() == 1 && updated.callAmount() > room.getConfig().getBootAmount() * 8 && RANDOM.nextInt(10) < 6) {
                    pack(room, bot.getId(), false);
                } else if (hand.category() >= 3 && updated.raiseAmount() != null && RANDOM.nextInt(10) < 4 && bot.getTokens() >= updated.raiseAmount()) {
                    bet(room, bot.getId(), true);
                } else {
                    bet(room, bot.getId(), false);
                }
            }
            return true;
        } catch (Exception e) {
            try {
                Player bot = room.getPlayers().get(room.getTurnIndex());
                if (bot.isBot()) {
                    pack(room, bot.getId(), true);
                    return true;
                }
            } catch (Exception ignored) {}
            return false;
        } finally {
            room.getLock().unlock();
        }
    }

    public RoomStateView buildStateFor(Room room, String viewerId) {
        room.getLock().lock();
        try {
            boolean isHost = viewerId.equals(room.getHostId());
            Player turnPlayer = (room.getPhase() == GamePhase.PLAYING && room.getTurnIndex() >= 0 && room.getTurnIndex() < room.getPlayers().size())
                    ? room.getPlayers().get(room.getTurnIndex())
                    : null;
            Player viewer = room.findPlayer(viewerId).orElse(null);

            boolean isSpectator = viewer == null && room.findSpectator(viewerId).isPresent();
            boolean isMyTurn = turnPlayer != null && turnPlayer.getId().equals(viewerId) && room.getPendingSideShow() == null;
            boolean canStart = isHost && room.getPhase() != GamePhase.PLAYING
                    && room.getPlayers().size() >= room.getConfig().getMinPlayers();

            RoomStateView.MyActionsView myActions = viewer == null ? null : new RoomStateView.MyActionsView(
                    isHost,
                    isMyTurn,
                    room.getPhase() == GamePhase.PLAYING && viewer.isInHand() && !viewer.isPacked() && !viewer.isSeen(),
                    (room.getPhase() == GamePhase.PLAYING && viewer.isInHand() && !viewer.isPacked())
                            ? getBetCosts(room, viewer)
                            : null,
                    canRequestSideShow(room, viewerId),
                    canCallShow(room, viewerId),
                    room.getPendingSideShow() != null && room.getPendingSideShow().targetId().equals(viewerId),
                    canStart
            );

            List<RoomStateView.PlayerView> playerViews = room.getPlayers().stream().map(p -> {
                boolean revealCards = (p.getId().equals(viewerId) && p.isSeen())
                        || (room.getPhase() == GamePhase.SHOWDOWN && p.isInHand() && !p.isPacked());
                List<Card> visibleCards = revealCards ? p.getCards() : null;
                HandEvaluation eval = (revealCards && p.getCards().size() == 3)
                        ? HandEvaluator.evaluate(p.getCards())
                        : null;
                return new RoomStateView.PlayerView(
                        p.getId(),
                        p.getName(),
                        p.getAvatar(),
                        p.getTokens(),
                        p.getTotalBuyIn(),
                        p.getTokens() - p.getTotalBuyIn(),
                        p.isBot(),
                        p.isConnected(),
                        p.isReady(),
                        p.isInHand(),
                        p.isSeen(),
                        p.isPacked(),
                        p.getCurrentBet(),
                        p.getGamesPlayed(),
                        p.getWins(),
                        visibleCards,
                        eval
                );
            }).toList();

            String dealerId = (room.getDealerIndex() >= 0 && room.getDealerIndex() < room.getPlayers().size())
                    ? room.getPlayers().get(room.getDealerIndex()).getId()
                    : null;

            return new RoomStateView(
                    room.getCode(),
                    room.getName(),
                    room.getHostId(),
                    isHost ? room.getInviteToken() : null, // STRICTLY host-only!
                    room.getConfig(),
                    room.getPhase(),
                    room.isLobbyLocked(),
                    room.getRoundNumber(),
                    room.getPot(),
                    room.getCurrentStake(),
                    dealerId,
                    turnPlayer != null ? turnPlayer.getId() : null,
                    room.getTurnDeadline(),
                    room.getPendingSideShow(),
                    room.getLastActionText(),
                    List.copyOf(room.getWinners()),
                    playerViews,
                    room.getLedger().stream().limit(40).toList(),
                    room.getActivityLog().stream().limit(30).toList(),
                    List.copyOf(room.getRoundHistory()),
                    myActions,
                    room.getSpectators().size(),
                    isSpectator
            );
        } finally {
            room.getLock().unlock();
        }
    }

    private Player requireTurn(Room room, String playerId) {
        if (room.getPhase() != GamePhase.PLAYING) {
            throw new IllegalStateException("No active hand.");
        }
        if (room.getPendingSideShow() != null) {
            throw new IllegalStateException("Waiting for Side Show response.");
        }
        if (room.getTurnIndex() < 0 || room.getTurnIndex() >= room.getPlayers().size()) {
            throw new IllegalStateException("Invalid turn state.");
        }
        Player current = room.getPlayers().get(room.getTurnIndex());
        if (!current.getId().equals(playerId)) {
            throw new IllegalStateException("It is not your turn.");
        }
        return current;
    }

    private void advanceTurn(Room room) {
        int next = getNextActiveIndex(room, room.getTurnIndex());
        room.setTurnIndex(next);
        resetTurnDeadline(room);
    }

    private void resetTurnDeadline(Room room) {
        room.setTurnDeadline(Instant.now().plusSeconds(room.getConfig().getTurnTimeoutSeconds()));
    }

    private int getNextActiveIndex(Room room, int fromIndex) {
        List<Player> players = room.getPlayers();
        if (players.isEmpty()) return -1;
        for (int offset = 1; offset <= players.size(); offset++) {
            int idx = (fromIndex + offset + players.size()) % players.size();
            Player p = players.get(idx);
            if (p.isInHand() && !p.isPacked()) return idx;
        }
        return -1;
    }

    private int getPreviousActiveIndex(Room room, int fromIndex) {
        List<Player> players = room.getPlayers();
        if (players.isEmpty()) return -1;
        for (int offset = 1; offset <= players.size(); offset++) {
            int idx = (fromIndex - offset + players.size()) % players.size();
            Player p = players.get(idx);
            if (p.isInHand() && !p.isPacked()) return idx;
        }
        return -1;
    }
}
