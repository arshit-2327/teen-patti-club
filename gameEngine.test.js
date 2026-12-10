import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateHand, compareHands, TeenPattiRoom } from './gameEngine.js';

const c = (rank, suit) => ({ rank, suit });

test('evaluateHand ranks all 6 Teen Patti categories correctly', () => {
  const trail = evaluateHand([c(14, 'S'), c(14, 'H'), c(14, 'D')]);
  const pureAKQ = evaluateHand([c(14, 'S'), c(13, 'S'), c(12, 'S')]);
  const pureA23 = evaluateHand([c(14, 'H'), c(2, 'H'), c(3, 'H')]);
  const pureKQJ = evaluateHand([c(13, 'D'), c(12, 'D'), c(11, 'D')]);
  const seq = evaluateHand([c(10, 'S'), c(9, 'H'), c(8, 'D')]);
  const color = evaluateHand([c(14, 'C'), c(10, 'C'), c(4, 'C')]);
  const pair = evaluateHand([c(9, 'S'), c(9, 'D'), c(14, 'H')]);
  const high = evaluateHand([c(14, 'S'), c(11, 'H'), c(7, 'D')]);

  assert.equal(trail.category, 6);
  assert.equal(pureAKQ.category, 5);
  assert.equal(pureA23.category, 5);
  assert.equal(seq.category, 4);
  assert.equal(color.category, 3);
  assert.equal(pair.category, 2);
  assert.equal(high.category, 1);

  assert.ok(compareHands(trail, pureAKQ) > 0);
  assert.ok(compareHands(pureAKQ, pureA23) > 0);
  assert.ok(compareHands(pureA23, pureKQJ) > 0);
  assert.ok(compareHands(pureKQJ, seq) > 0);
  assert.ok(compareHands(seq, color) > 0);
  assert.ok(compareHands(color, pair) > 0);
  assert.ok(compareHands(pair, high) > 0);
});

test('TeenPattiRoom handles boot, blind/seen betting, top-up, and pack win', () => {
  const room = new TeenPattiRoom({
    code: 'TEST01',
    name: 'Diwali Night',
    hostId: 'p1',
    config: { startingTokens: 1000, bootAmount: 10, maxChaal: 640 },
  });

  room.addPlayer({ id: 'p1', name: 'Aarav' });
  room.addPlayer({ id: 'p2', name: 'Diya' });
  room.startHand('p1');

  assert.equal(room.pot, 20);
  assert.equal(room.players[0].tokens, 990);
  assert.equal(room.players[1].tokens, 990);

  // Blind player shouldn't see cards in public state
  const stateBeforeSee = room.getPublicStateFor('p2');
  assert.equal(stateBeforeSee.players[1].cards, null);

  // p2 sees cards
  room.seeCards('p2');
  const stateAfterSee = room.getPublicStateFor('p2');
  assert.equal(stateAfterSee.players[1].cards.length, 3);
  // p1 still cannot see p2's cards
  const p1View = room.getPublicStateFor('p1');
  assert.equal(p1View.players[1].cards, null);

  // First turn is p2 (next after dealer p1)
  assert.equal(room.players[room.turnIndex].id, 'p2');
  room.bet('p2', false); // Seen player pays 2 * 10 = 20
  assert.equal(room.pot, 40);
  assert.equal(room.players[1].tokens, 970);

  // p1 is blind and raises (2 * 10 = 20, currentStake becomes 20)
  assert.equal(room.players[room.turnIndex].id, 'p1');
  room.bet('p1', true);
  assert.equal(room.pot, 60);
  assert.equal(room.currentStake, 20);

  // p2 packs -> p1 wins pot
  room.pack('p2');
  assert.equal(room.phase, 'showdown');
  assert.equal(room.winners[0].playerId, 'p1');
  assert.equal(room.players[0].tokens, 1030);

  // Top-up tokens
  room.topUpTokens('p1', 'p2', 500);
  assert.equal(room.players[1].tokens, 1470);
  assert.equal(room.players[1].totalBuyIn, 1500);
});
