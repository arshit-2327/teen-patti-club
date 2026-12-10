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
}
