import { randomInt } from 'node:crypto';

export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // 11=J, 12=Q, 13=K, 14=A

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

export function shuffleDeck(deck) {
  const copy = deck.map((c) => ({ ...c }));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatRank(rank) {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

/**
 * Evaluates a 3-card Teen Patti hand.
 * Category ranks:
 * 6: Trail (Three of a Kind)
 * 5: Pure Sequence (Straight Flush)
 * 4: Sequence (Straight)
 * 3: Color (Flush)
 * 2: Pair
 * 1: High Card
 */
export function evaluateHand(cards) {
  if (!Array.isArray(cards) || cards.length !== 3) {
    throw new Error('Teen Patti hand must contain exactly 3 cards');
  }

  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const suits = sorted.map((c) => c.suit);

  const isFlush = suits[0] === suits[1] && suits[1] === suits[2];
  const isTrail = ranks[0] === ranks[1] && ranks[1] === ranks[2];

  // Sequence check: normal consecutive or A-2-3 (14, 3, 2)
  let sequenceScore = 0;
  if (ranks[0] === 14 && ranks[1] === 13 && ranks[2] === 12) {
    sequenceScore = 15; // A-K-Q is highest sequence
  } else if (ranks[0] === 14 && ranks[1] === 3 && ranks[2] === 2) {
    sequenceScore = 14; // A-2-3 is second highest in Teen Patti
  } else if (ranks[0] - 1 === ranks[1] && ranks[1] - 1 === ranks[2]) {
    sequenceScore = ranks[0]; // K-Q-J = 13 down to 4-3-2 = 4
  }
  const isSequence = sequenceScore > 0;

  if (isTrail) {
    return {
      category: 6,
      categoryName: 'Trail',
      tiebreakers: [ranks[0]],
      label: `Trail of ${formatRank(ranks[0])}s`,
    };
  }

  if (isFlush && isSequence) {
    return {
      category: 5,
      categoryName: 'Pure Sequence',
      tiebreakers: [sequenceScore],
      label: `Pure Sequence (${ranks.map(formatRank).join('-')})`,
    };
  }

  if (isSequence) {
    return {
      category: 4,
      categoryName: 'Sequence',
      tiebreakers: [sequenceScore],
      label: `Sequence (${ranks.map(formatRank).join('-')})`,
    };
  }

  if (isFlush) {
    return {
      category: 3,
      categoryName: 'Color',
      tiebreakers: ranks,
      label: `Color (${formatRank(ranks[0])} High)`,
    };
  }

  if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) {
    const pairRank = ranks[1];
    const kicker = ranks[0] === pairRank ? ranks[2] : ranks[0];
    return {
      category: 2,
      categoryName: 'Pair',
      tiebreakers: [pairRank, kicker],
      label: `Pair of ${formatRank(pairRank)}s`,
    };
  }

  return {
    category: 1,
    categoryName: 'High Card',
    tiebreakers: ranks,
    label: `High Card ${formatRank(ranks[0])}`,
  };
}

export function compareHands(handA, handB) {
  if (handA.category !== handB.category) {
    return handA.category - handB.category;
  }
  const len = Math.max(handA.tiebreakers.length, handB.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const a = handA.tiebreakers[i] ?? 0;
    const b = handB.tiebreakers[i] ?? 0;
    if (a !== b) return a - b;
  }
  return 0;
}

export class TeenPattiRoom {
  constructor({ code, name, hostId, config = {} }) {
    this.code = code;
    this.name = name || 'Friendly 3 Patti Table';
    this.hostId = hostId;
    this.config = {
      startingTokens: Math.max(100, Number(config.startingTokens) || 1000),
      bootAmount: Math.max(5, Number(config.bootAmount) || 10),
      maxChaal: Math.max(40, Number(config.maxChaal) || 1280),
      potLimit: Math.max(200, Number(config.potLimit) || 10240),
      allowSelfTopUp: config.allowSelfTopUp !== false,
    };

    this.players = [];
    this.ledger = [];
    this.phase = 'waiting'; // 'waiting' | 'playing' | 'showdown'
    this.pot = 0;
    this.currentStake = this.config.bootAmount;
    this.dealerIndex = -1;
    this.turnIndex = -1;
    this.pendingSideShow = null;
    this.lastActionText = 'Waiting for players to join...';
    this.winners = [];
    this.roundNumber = 0;
  }

  addLedgerEntry(type, player, amount, note) {
    this.ledger.unshift({
      id: `${Date.now()}-${randomInt(1000, 9999)}`,
      timestamp: new Date().toISOString(),
      type,
      playerId: player?.id ?? null,
      playerName: player?.name ?? 'Table',
      amount,
      note,
    });
    if (this.ledger.length > 100) {
      this.ledger.length = 100;
    }
  }

  addPlayer({ id, name, isBot = false }) {
    if (this.players.length >= 6) {
      throw new Error('Table is full (maximum 6 players)');
    }
    const existing = this.players.find((p) => p.id === id);
    if (existing) {
      existing.connected = true;
      return existing;
    }

    const cleanName = String(name || 'Player').trim().slice(0, 20) || 'Player';
    const player = {
      id,
      name: cleanName,
      tokens: this.config.startingTokens,
      totalBuyIn: this.config.startingTokens,
      isBot,
      connected: true,
      cards: [],
      seen: false,
      packed: this.phase === 'playing', // Joiners during a hand sit out until next hand
      inHand: false,
      currentBet: 0,
    };

    this.players.push(player);
    this.addLedgerEntry('buyin', player, this.config.startingTokens, 'Initial friendly token stack');
    this.lastActionText = `${player.name} joined with ${player.tokens} tokens.`;
    return player;
  }

  removePlayer(playerId) {
    const idx = this.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const player = this.players[idx];

    if (this.phase === 'playing' && player.inHand && !player.packed) {
      this.pack(playerId, true);
    }

    this.players.splice(idx, 1);

    if (this.hostId === playerId && this.players.length > 0) {
      const nextHuman = this.players.find((p) => !p.isBot) || this.players[0];
      this.hostId = nextHuman.id;
    }

    if (this.turnIndex >= this.players.length) {
      this.turnIndex = 0;
    }
    this.lastActionText = `${player.name} left the table.`;
  }

  topUpTokens(requesterId, targetPlayerId, amount) {
    const cleanAmount = Math.floor(Number(amount));
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > 100000) {
      throw new Error('Invalid token amount');
    }
    const isHost = requesterId === this.hostId;
    if (!isHost && (!this.config.allowSelfTopUp || requesterId !== targetPlayerId)) {
      throw new Error('Only the host can add tokens for other players');
    }
    const target = this.players.find((p) => p.id === targetPlayerId);
    if (!target) {
      throw new Error('Player not found');
    }

    target.tokens += cleanAmount;
    target.totalBuyIn += cleanAmount;
    const type = requesterId === targetPlayerId ? 'buyin' : 'grant';
    const note =
      type === 'buyin'
        ? `Added ${cleanAmount} friendly tokens`
        : `Host granted ${cleanAmount} tokens`;
    this.addLedgerEntry(type, target, cleanAmount, note);
    this.lastActionText = `${target.name} received +${cleanAmount} tokens.`;
    return target;
  }

  getActivePlayers() {
    return this.players.filter((p) => p.inHand && !p.packed);
  }

  getNextActiveIndex(fromIndex) {
    if (this.players.length === 0) return -1;
    for (let offset = 1; offset <= this.players.length; offset++) {
      const idx = (fromIndex + offset) % this.players.length;
      const p = this.players[idx];
      if (p.inHand && !p.packed) return idx;
    }
    return -1;
  }

  getPreviousActiveIndex(fromIndex) {
    if (this.players.length === 0) return -1;
    for (let offset = 1; offset <= this.players.length; offset++) {
      const idx = (fromIndex - offset + this.players.length) % this.players.length;
      const p = this.players[idx];
      if (p.inHand && !p.packed) return idx;
    }
    return -1;
  }

  startHand(requesterId) {
    if (requesterId && requesterId !== this.hostId && this.phase === 'waiting') {
      throw new Error('Only the host can start the first hand');
    }
    if (this.phase === 'playing') {
      throw new Error('A hand is already in progress');
    }

    const eligible = this.players.filter((p) => p.tokens >= this.config.bootAmount);
    if (eligible.length < 2) {
      throw new Error(`Need at least 2 players with ${this.config.bootAmount}+ tokens to deal`);
    }

    this.roundNumber += 1;
    this.pot = 0;
    this.currentStake = this.config.bootAmount;
    this.pendingSideShow = null;
    this.winners = [];

    const deck = shuffleDeck(createDeck());
    let deckIdx = 0;

    for (const p of this.players) {
      if (p.tokens >= this.config.bootAmount) {
        p.tokens -= this.config.bootAmount;
        p.inHand = true;
        p.packed = false;
        p.seen = false;
        p.currentBet = this.config.bootAmount;
        p.cards = [deck[deckIdx++], deck[deckIdx++], deck[deckIdx++]];
        this.pot += this.config.bootAmount;
        this.addLedgerEntry('boot', p, -this.config.bootAmount, `Round #${this.roundNumber} boot`);
      } else {
        p.inHand = false;
        p.packed = true;
        p.seen = false;
        p.currentBet = 0;
        p.cards = [];
      }
    }

    this.phase = 'playing';
    this.dealerIndex = this.getNextActiveIndex(this.dealerIndex);
    this.turnIndex = this.getNextActiveIndex(this.dealerIndex);
    const turnPlayer = this.players[this.turnIndex];
    this.lastActionText = `Round #${this.roundNumber} started! Boot ${this.config.bootAmount} collected. ${turnPlayer.name}'s turn.`;
  }

  requireTurn(playerId) {
    if (this.phase !== 'playing') {
      throw new Error('No active hand');
    }
    if (this.pendingSideShow) {
      throw new Error('Waiting for side show response');
    }
    const player = this.players[this.turnIndex];
    if (!player || player.id !== playerId) {
      throw new Error('It is not your turn');
    }
    return player;
  }

  seeCards(playerId) {
    if (this.phase !== 'playing') {
      throw new Error('No active hand');
    }
    const player = this.players.find((p) => p.id === playerId);
    if (!player || !player.inHand || player.packed) {
      throw new Error('You are not active in this hand');
    }
    if (!player.seen) {
      player.seen = true;
      this.lastActionText = `${player.name} saw their cards.`;
    }
    return player.cards;
  }

  getBetCosts(player) {
    const base = player.seen ? this.currentStake * 2 : this.currentStake;
    const raise = base * 2;
    const maxForPlayer = player.seen ? this.config.maxChaal : Math.floor(this.config.maxChaal / 2);
    const canRaise = raise <= maxForPlayer;
    return {
      callAmount: Math.min(base, maxForPlayer),
      raiseAmount: canRaise ? raise : null,
    };
  }

  bet(playerId, isRaise = false) {
    const player = this.requireTurn(playerId);
    const { callAmount, raiseAmount } = this.getBetCosts(player);
    const amount = isRaise ? raiseAmount : callAmount;

    if (amount === null) {
      throw new Error('Maximum chaal limit reached');
    }
    if (player.tokens < amount) {
      throw new Error(`Not enough tokens (need ${amount}). Top up your tokens or Pack.`);
    }

    player.tokens -= amount;
    player.currentBet += amount;
    this.pot += amount;

    if (isRaise) {
      this.currentStake = this.currentStake * 2;
    }

    const actionWord = player.seen ? (isRaise ? 'raised Chaal' : 'played Chaal') : (isRaise ? 'raised Blind' : 'played Blind');
    this.addLedgerEntry('bet', player, -amount, `${actionWord} (${amount})`);
    this.lastActionText = `${player.name} ${actionWord} ${amount} tokens.`;

    if (this.pot >= this.config.potLimit) {
      this.lastActionText = `Pot limit (${this.config.potLimit}) reached! Auto-Showdown!`;
      this.resolveShowdown();
      return;
    }

    this.turnIndex = this.getNextActiveIndex(this.turnIndex);
  }

  pack(playerId, force = false) {
    if (this.phase !== 'playing') {
      throw new Error('No active hand');
    }
    const player = force ? this.players.find((p) => p.id === playerId) : this.requireTurn(playerId);
    if (!player || player.packed) return;

    player.packed = true;
    const active = this.getActivePlayers();

    if (active.length === 1) {
      const winner = active[0];
      winner.tokens += this.pot;
      this.winners = [
        {
          playerId: winner.id,
          playerName: winner.name,
          amount: this.pot,
          hand: null,
        },
      ];
      this.addLedgerEntry('win', winner, this.pot, `Won pot by fold (Round #${this.roundNumber})`);
      this.phase = 'showdown';
      this.pendingSideShow = null;
      this.lastActionText = `${player.name} packed. ${winner.name} wins ${this.pot} tokens!`;
      return;
    }

    this.lastActionText = `${player.name} packed.`;
    if (this.players[this.turnIndex]?.id === playerId) {
      this.turnIndex = this.getNextActiveIndex(this.turnIndex);
    }
  }

  canRequestSideShow(playerId) {
    if (this.phase !== 'playing' || this.pendingSideShow) return false;
    const current = this.players[this.turnIndex];
    if (!current || current.id !== playerId || !current.seen) return false;
    const active = this.getActivePlayers();
    if (active.length <= 2) return false;
    const prevIdx = this.getPreviousActiveIndex(this.turnIndex);
    const prevPlayer = this.players[prevIdx];
    return Boolean(prevPlayer && prevPlayer.seen && prevPlayer.id !== playerId);
  }

  requestSideShow(playerId) {
    const player = this.requireTurn(playerId);
    if (!this.canRequestSideShow(playerId)) {
      throw new Error('Side show is not available right now');
    }
    const { callAmount } = this.getBetCosts(player);
    if (player.tokens < callAmount) {
      throw new Error(`Need ${callAmount} tokens to request a Side Show`);
    }

    player.tokens -= callAmount;
    player.currentBet += callAmount;
    this.pot += callAmount;
    this.addLedgerEntry('bet', player, -callAmount, `Side Show fee (${callAmount})`);

    const prevIdx = this.getPreviousActiveIndex(this.turnIndex);
    const target = this.players[prevIdx];
    this.pendingSideShow = {
      requesterId: player.id,
      requesterName: player.name,
      targetId: target.id,
      targetName: target.name,
    };
    this.lastActionText = `${player.name} requested a Side Show with ${target.name}.`;
  }

  respondSideShow(targetId, accept) {
    if (!this.pendingSideShow || this.pendingSideShow.targetId !== targetId) {
      throw new Error('No pending side show for you');
    }
    const requester = this.players.find((p) => p.id === this.pendingSideShow.requesterId);
    const target = this.players.find((p) => p.id === targetId);
    this.pendingSideShow = null;

    if (!accept || !requester || !target) {
      this.lastActionText = `${target?.name || 'Player'} declined the Side Show.`;
      this.turnIndex = this.getNextActiveIndex(this.turnIndex);
      return;
    }

    const handReq = evaluateHand(requester.cards);
    const handTgt = evaluateHand(target.cards);
    const cmp = compareHands(handReq, handTgt);

    // If requester wins (>0), target packs; on tie or loss (<=0), requester packs
    if (cmp > 0) {
      target.packed = true;
      this.lastActionText = `Side Show: ${requester.name} beat ${target.name}! ${target.name} packed.`;
    } else {
      requester.packed = true;
      this.lastActionText = `Side Show: ${target.name} beat ${requester.name}! ${requester.name} packed.`;
    }

    this.turnIndex = this.getNextActiveIndex(this.turnIndex);
  }

  canCallShow(playerId) {
    if (this.phase !== 'playing' || this.pendingSideShow) return false;
    const current = this.players[this.turnIndex];
    if (!current || current.id !== playerId) return false;
    return this.getActivePlayers().length === 2;
  }

  callShow(playerId) {
    const player = this.requireTurn(playerId);
    if (!this.canCallShow(playerId)) {
      throw new Error('Show is only available when 2 players remain');
    }
    const { callAmount } = this.getBetCosts(player);
    if (player.tokens < callAmount) {
      throw new Error(`Need ${callAmount} tokens to call Show`);
    }

    player.tokens -= callAmount;
    player.currentBet += callAmount;
    this.pot += callAmount;
    this.addLedgerEntry('bet', player, -callAmount, `Show fee (${callAmount})`);

    this.resolveShowdown(player.name);
  }

  resolveShowdown(callerName = null) {
    const active = this.getActivePlayers();
    const evaluated = active.map((p) => ({
      player: p,
      hand: evaluateHand(p.cards),
    }));

    evaluated.sort((a, b) => compareHands(b.hand, a.hand));
    const bestHand = evaluated[0].hand;
    const winningEntries = evaluated.filter((e) => compareHands(e.hand, bestHand) === 0);

    const share = Math.floor(this.pot / winningEntries.length);
    let remainder = this.pot - share * winningEntries.length;

    this.winners = winningEntries.map((entry) => {
      const bonus = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      const wonAmount = share + bonus;
      entry.player.tokens += wonAmount;
      this.addLedgerEntry(
        'win',
        entry.player,
        wonAmount,
        `Won showdown with ${entry.hand.label} (Round #${this.roundNumber})`
      );
      return {
        playerId: entry.player.id,
        playerName: entry.player.name,
        amount: wonAmount,
        hand: entry.hand,
      };
    });

    this.phase = 'showdown';
    this.pendingSideShow = null;
    const prefix = callerName ? `${callerName} called Show! ` : '';
    const winNames = this.winners.map((w) => `${w.playerName} (${w.hand.label})`).join(' & ');
    this.lastActionText = `${prefix}${winNames} won ${this.pot} tokens!`;
  }

  getPublicStateFor(viewerId) {
    const turnPlayer = this.phase === 'playing' ? this.players[this.turnIndex] : null;
    const viewer = this.players.find((p) => p.id === viewerId) || null;
    const isMyTurn = Boolean(turnPlayer && turnPlayer.id === viewerId && !this.pendingSideShow);

    return {
      code: this.code,
      name: this.name,
      hostId: this.hostId,
      config: this.config,
      phase: this.phase,
      roundNumber: this.roundNumber,
      pot: this.pot,
      currentStake: this.currentStake,
      dealerId: this.players[this.dealerIndex]?.id ?? null,
      turnPlayerId: turnPlayer?.id ?? null,
      pendingSideShow: this.pendingSideShow,
      lastActionText: this.lastActionText,
      winners: this.winners,
      ledger: this.ledger.slice(0, 30),
      myActions: viewer
        ? {
            isTurn: isMyTurn,
            canSee: this.phase === 'playing' && viewer.inHand && !viewer.packed && !viewer.seen,
            betCosts: this.phase === 'playing' && viewer.inHand && !viewer.packed ? this.getBetCosts(viewer) : null,
            canSideShow: this.canRequestSideShow(viewerId),
            canShow: this.canCallShow(viewerId),
            mustRespondSideShow: this.pendingSideShow?.targetId === viewerId,
          }
        : null,
      players: this.players.map((p) => {
        const revealCards =
          (p.id === viewerId && p.seen) ||
          (this.phase === 'showdown' && p.inHand && !p.packed);
        return {
          id: p.id,
          name: p.name,
          tokens: p.tokens,
          totalBuyIn: p.totalBuyIn,
          netTokens: p.tokens - p.totalBuyIn,
          isBot: p.isBot,
          connected: p.connected,
          inHand: p.inHand,
          seen: p.seen,
          packed: p.packed,
          currentBet: p.currentBet,
          cards: revealCards ? p.cards : null,
          handEval: revealCards && p.cards.length === 3 ? evaluateHand(p.cards) : null,
        };
      }),
    };
  }
}
