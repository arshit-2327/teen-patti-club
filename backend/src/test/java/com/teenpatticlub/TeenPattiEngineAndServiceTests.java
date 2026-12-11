package com.teenpatticlub;

import com.teenpatticlub.dto.CreateRoomRequest;
import com.teenpatticlub.dto.JoinRoomRequest;
import com.teenpatticlub.dto.RoomCredentialsResponse;
import com.teenpatticlub.dto.RoomStateView;
import com.teenpatticlub.engine.Card;
import com.teenpatticlub.engine.Deck;
import com.teenpatticlub.engine.HandEvaluation;
import com.teenpatticlub.engine.HandEvaluator;
import com.teenpatticlub.engine.Suit;
import com.teenpatticlub.model.GamePhase;
import com.teenpatticlub.model.Room;
import com.teenpatticlub.service.GameService;
import com.teenpatticlub.service.RoomManager;
import com.teenpatticlub.service.WalletService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class TeenPattiEngineAndServiceTests {

    private Card c(int r, Suit s) {
        return new Card(r, s);
    }

    @Test
    void deckHas52UniqueCards() {
        List<Card> deck = Deck.createShuffledDeck();
        assertEquals(52, deck.size());
        assertEquals(52, deck.stream().distinct().count());
    }

    @Test
    void handEvaluatorRanksAll6CategoriesAndSpecialSequences() {
        HandEvaluation trail = HandEvaluator.evaluate(List.of(c(14, Suit.S), c(14, Suit.H), c(14, Suit.D)));
        HandEvaluation pureAKQ = HandEvaluator.evaluate(List.of(c(14, Suit.S), c(13, Suit.S), c(12, Suit.S)));
        HandEvaluation pureA23 = HandEvaluator.evaluate(List.of(c(14, Suit.H), c(2, Suit.H), c(3, Suit.H)));
        HandEvaluation pureKQJ = HandEvaluator.evaluate(List.of(c(13, Suit.D), c(12, Suit.D), c(11, Suit.D)));
        HandEvaluation seq = HandEvaluator.evaluate(List.of(c(10, Suit.S), c(9, Suit.H), c(8, Suit.D)));
        HandEvaluation color = HandEvaluator.evaluate(List.of(c(14, Suit.C), c(10, Suit.C), c(4, Suit.C)));
        HandEvaluation pair = HandEvaluator.evaluate(List.of(c(9, Suit.S), c(9, Suit.D), c(14, Suit.H)));
        HandEvaluation high = HandEvaluator.evaluate(List.of(c(14, Suit.S), c(11, Suit.H), c(7, Suit.D)));

        assertEquals(6, trail.category());
        assertEquals(5, pureAKQ.category());
        assertEquals(5, pureA23.category());
        assertEquals(4, seq.category());
        assertEquals(3, color.category());
        assertEquals(2, pair.category());
        assertEquals(1, high.category());

        assertTrue(HandEvaluator.compare(trail, pureAKQ) > 0);
        assertTrue(HandEvaluator.compare(pureAKQ, pureA23) > 0);
        assertTrue(HandEvaluator.compare(pureA23, pureKQJ) > 0);
        assertTrue(HandEvaluator.compare(pureKQJ, seq) > 0);
        assertTrue(HandEvaluator.compare(seq, color) > 0);
        assertTrue(HandEvaluator.compare(color, pair) > 0);
        assertTrue(HandEvaluator.compare(pair, high) > 0);
    }

    @Test
    void hostOnlyInviteAndPreGameRemovalAndSecurity() {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);
        GameService gs = new GameService(wallet);

        RoomCredentialsResponse hostCreds = rm.createRoom(new CreateRoomRequest(
                "Aarav", "👑", "VIP Room", 2, 6, 1000L, 10L, 1280L, 10240L, true, true, true
        ));
        assertTrue(hostCreds.host());
        assertNotNull(hostCreds.inviteToken());

        // Private room rejects manual code without inviteToken
        assertThrows(SecurityException.class, () ->
                rm.joinRoom(new JoinRoomRequest("Diya", "♦", hostCreds.roomCode(), null)));

        // Joining with valid inviteToken succeeds and hides inviteToken from non-host
        RoomCredentialsResponse p2Creds = rm.joinRoom(new JoinRoomRequest(
                "Diya", "♦", null, hostCreds.inviteToken()));
        assertFalse(p2Creds.host());
        assertNull(p2Creds.inviteToken());

        Room room = rm.getRoomOrThrow(hostCreds.roomCode());
        RoomStateView p2View = gs.buildStateFor(room, p2Creds.playerId());
        assertNull(p2View.inviteToken());

        RoomStateView hostView = gs.buildStateFor(room, hostCreds.playerId());
        assertEquals(hostCreds.inviteToken(), hostView.inviteToken());

        // Non-host cannot remove another player
        assertThrows(SecurityException.class, () ->
                rm.removePlayerPreGame(room, p2Creds.playerId(), hostCreds.playerId()));

        // Host removes player 2 before game starts
        rm.removePlayerPreGame(room, hostCreds.playerId(), p2Creds.playerId());
        assertEquals(1, room.getPlayers().size());
        assertTrue(room.getRemovedSessionTokens().contains(p2Creds.sessionToken()));
    }

    @Test
    void fullGameFlowBlindSeenSideShowShowdownAndLedger() {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);
        GameService gs = new GameService(wallet);

        RoomCredentialsResponse p1 = rm.createRoom(new CreateRoomRequest(
                "Aarav", "♠", "Table 1", 2, 6, 1000L, 10L, 640L, 10240L, true, true, false));
        RoomCredentialsResponse p2 = rm.joinRoom(new JoinRoomRequest("Diya", "♥", p1.roomCode(), null));
        RoomCredentialsResponse p3 = rm.joinRoom(new JoinRoomRequest("Kabir", "♣", p1.roomCode(), null));

        Room room = rm.getRoomOrThrow(p1.roomCode());
        gs.startHand(room, p1.playerId());

        assertEquals(GamePhase.PLAYING, room.getPhase());
        assertEquals(30, room.getPot());

        // Hidden cards not exposed to other players
        RoomStateView p1View = gs.buildStateFor(room, p1.playerId());
        assertNull(p1View.players().get(1).cards());

        // Host cannot remove players during active hand
        assertThrows(IllegalStateException.class, () ->
                rm.removePlayerPreGame(room, p1.playerId(), p2.playerId()));

        // Turn 1 is p2 (after dealer p1)
        gs.seeCards(room, p2.playerId());
        assertNotNull(gs.buildStateFor(room, p2.playerId()).players().get(1).cards());
        gs.bet(room, p2.playerId(), false); // Seen pays 20
        assertEquals(50, room.getPot());

        // Turn 2 is p3 (blind raises 2x = 20, currentStake -> 20)
        gs.bet(room, p3.playerId(), true);
        assertEquals(70, room.getPot());
        assertEquals(20, room.getCurrentStake());

        // Turn 3 is p1 (packs)
        gs.pack(room, p1.playerId(), false);
        assertEquals(2, room.getActivePlayers().size());

        // Now 2 players left -> p2 can call Show
        gs.callShow(room, p2.playerId());
        assertEquals(GamePhase.SHOWDOWN, room.getPhase());
        assertFalse(room.getWinners().isEmpty());

        // Total tokens across all players must still equal 3000 (zero-sum conservation!)
        long totalTokens = room.getPlayers().stream().mapToLong(com.teenpatticlub.model.Player::getTokens).sum();
        assertEquals(3000L, totalTokens);
    }

    @Test
    void duplicateActionPreventionAndConcurrentBetting() throws InterruptedException {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);
        GameService gs = new GameService(wallet);

        RoomCredentialsResponse p1 = rm.createRoom(new CreateRoomRequest(
                "Host", "♠", "Concurrency", 2, 6, 1000L, 10L, 640L, 10240L, true, true, false));
        RoomCredentialsResponse p2 = rm.joinRoom(new JoinRoomRequest("P2", "♥", p1.roomCode(), null));
        Room room = rm.getRoomOrThrow(p1.roomCode());

        assertTrue(gs.markActionProcessed(room, "act-1"));
        assertFalse(gs.markActionProcessed(room, "act-1"));

        gs.startHand(room, p1.playerId());

        // Concurrent bets by p2: only 1 should succeed because turn advances immediately
        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch latch = new CountDownLatch(4);
        AtomicInteger successes = new AtomicInteger();

        for (int i = 0; i < 4; i++) {
            pool.submit(() -> {
                try {
                    gs.bet(room, p2.playerId(), false);
                    successes.incrementAndGet();
                } catch (Exception ignored) {
                } finally {
                    latch.countDown();
                }
            });
        }
        latch.await();
        pool.shutdownNow();
        assertEquals(1, successes.get());
    }

    @Test
    void tokenGrantBannedWhenDisabled() {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);

        RoomCredentialsResponse host = rm.createRoom(new CreateRoomRequest(
                "Host", "♠", "No Grant Room", 2, 8, 1000L, 10L, 640L, 10240L, false, true, false));
        RoomCredentialsResponse p2 = rm.joinRoom(new JoinRoomRequest("P2", "♥", host.roomCode(), null));
        Room room = rm.getRoomOrThrow(host.roomCode());

        // Neither self top-up nor host grant is allowed when allowSelfTopUp is false
        assertThrows(IllegalStateException.class, () ->
                wallet.topUpTokens(room, p2.playerId(), p2.playerId(), 500L));
        assertThrows(IllegalStateException.class, () ->
                wallet.topUpTokens(room, host.playerId(), p2.playerId(), 500L));
        assertThrows(IllegalStateException.class, () ->
                wallet.topUpTokens(room, host.playerId(), host.playerId(), 500L));
        assertEquals(1000L, room.findPlayer(p2.playerId()).orElseThrow().getTokens());
    }

    @Test
    void mandatorySideShowResolvesImmediatelyWithoutAcceptDecline() {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);
        GameService gs = new GameService(wallet);

        RoomCredentialsResponse p1 = rm.createRoom(new CreateRoomRequest(
                "Aarav", "♠", "SideShow", 2, 8, 1000L, 10L, 640L, 10240L, true, true, false));
        RoomCredentialsResponse p2 = rm.joinRoom(new JoinRoomRequest("Diya", "♥", p1.roomCode(), null));
        RoomCredentialsResponse p3 = rm.joinRoom(new JoinRoomRequest("Kabir", "♣", p1.roomCode(), null));

        Room room = rm.getRoomOrThrow(p1.roomCode());
        gs.startHand(room, p1.playerId());

        // p2 is first turn (after dealer p1); p2 sees and bets
        gs.seeCards(room, p2.playerId());
        gs.bet(room, p2.playerId(), false);

        // p3's turn: p3 sees and requests Side Show against p2 (previous seen player)
        gs.seeCards(room, p3.playerId());
        assertTrue(gs.canRequestSideShow(room, p3.playerId()));
        gs.requestSideShow(room, p3.playerId());

        // Mandatory side show: no pendingSideShow, one of p2/p3 is immediately packed, turn advances to p1
        assertNull(room.getPendingSideShow());
        assertEquals(2, room.getActivePlayers().size());
        assertEquals(p1.playerId(), room.getPlayers().get(room.getTurnIndex()).getId());
    }

    @Test
    void supportsUpToEightPlayersAndDealsUniqueCards() {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);
        GameService gs = new GameService(wallet);

        RoomCredentialsResponse host = rm.createRoom(new CreateRoomRequest(
                "Host", "♠", "8-Seat Table", 2, 8, 1000L, 10L, 640L, 10240L, false, true, false));
        for (int i = 2; i <= 8; i++) {
            rm.joinRoom(new JoinRoomRequest("Player" + i, "♥", host.roomCode(), null));
        }

        // 9th player is rejected
        assertThrows(IllegalStateException.class, () ->
                rm.joinRoom(new JoinRoomRequest("Player9", "♣", host.roomCode(), null)));

        Room room = rm.getRoomOrThrow(host.roomCode());
        assertEquals(8, room.getPlayers().size());

        gs.startHand(room, host.playerId());
        assertEquals(GamePhase.PLAYING, room.getPhase());

        long uniqueDealtCards = room.getPlayers().stream()
                .flatMap(p -> p.getCards().stream())
                .distinct()
                .count();
        assertEquals(24, uniqueDealtCards);
    }

    @Test
    void spectatorModeStatsAndRoomExpiryWork() {
        WalletService wallet = new WalletService();
        RoomManager rm = new RoomManager(wallet);
        GameService gs = new GameService(wallet);

        RoomCredentialsResponse host = rm.createRoom(new CreateRoomRequest(
                "Host", "♠", "Spec & Stats", 2, 8, 1000L, 10L, 640L, 10240L, false, true, false));
        RoomCredentialsResponse p2 = rm.joinRoom(new JoinRoomRequest("Player2", "♥", host.roomCode(), null));
        RoomCredentialsResponse spec = rm.joinRoom(new JoinRoomRequest("Watcher", "👁", host.roomCode(), null, true));

        assertTrue(spec.spectator());
        Room room = rm.getRoomOrThrow(host.roomCode());
        assertEquals(2, room.getPlayers().size());
        assertEquals(1, room.getSpectators().size());

        gs.startHand(room, host.playerId());
        RoomStateView specView = gs.buildStateFor(room, spec.playerId());
        assertTrue(specView.spectator());
        assertNull(specView.myActions());
        assertEquals(1, specView.spectatorCount());
        // Spectators cannot see hidden cards during active hand
        assertNull(specView.players().get(0).cards());

        // Pack p2 -> host wins; check gamesPlayed and wins stats
        gs.pack(room, p2.playerId(), false);
        RoomStateView afterWin = gs.buildStateFor(room, host.playerId());
        var hostView = afterWin.players().stream().filter(p -> p.id().equals(host.playerId())).findFirst().orElseThrow();
        var p2View = afterWin.players().stream().filter(p -> p.id().equals(p2.playerId())).findFirst().orElseThrow();
        assertEquals(1, hostView.gamesPlayed());
        assertEquals(1, hostView.wins());
        assertEquals(1, p2View.gamesPlayed());
        assertEquals(0, p2View.wins());

        // Room expiry clears abandoned rooms
        room.getPlayers().forEach(p -> p.setConnected(false));
        room.getSpectators().clear();
        assertEquals(0, rm.expireAbandonedRooms(java.time.Duration.ofMinutes(30)));
        assertEquals(1, rm.expireAbandonedRooms(java.time.Duration.ZERO));
        assertTrue(rm.findRoom(host.roomCode()).isEmpty());
    }

    @Test
    void balancedDealProducesUniqueCardsAndMoreSequencesAndPairs() {
        int rounds = 60;
        int totalHands = rounds * 4;
        int nonHighCardHands = 0;

        for (int r = 0; r < rounds; r++) {
            List<List<Card>> hands = Deck.dealBalancedHands(4);
            assertEquals(4, hands.size());
            long unique = hands.stream().flatMap(List::stream).distinct().count();
            assertEquals(12, unique);

            for (List<Card> hand : hands) {
                HandEvaluation eval = HandEvaluator.evaluate(hand);
                if (eval.category() >= 2) {
                    nonHighCardHands++;
                }
            }
        }

        // Standard random 3-card dealing yields ~25.6% non-High-Card hands;
        // balanced adaptive dealing should yield significantly more (> 45%).
        assertTrue(nonHighCardHands > totalHands * 0.45,
                "Expected >45% Pair/Color/Sequence/Trail hands, got " + nonHighCardHands + "/" + totalHands);
    }
}
