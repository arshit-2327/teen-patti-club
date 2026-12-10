const SUIT_SYMBOLS = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RED_SUITS = new Set(['H', 'D']);

function formatRank(rank) {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

const el = (id) => document.getElementById(id);

const lobbyView = el('lobby-view');
const tableView = el('table-view');
const toastEl = el('toast');

const bankDialog = el('bank-dialog');
const ledgerDialog = el('ledger-dialog');
const rulesDialog = el('rules-dialog');
const sideshowDialog = el('sideshow-dialog');

for (const dlg of [bankDialog, ledgerDialog, rulesDialog, sideshowDialog]) {
  dlg.addEventListener('close', () => {
    dlg.returnValue = '';
  });
}

let ws = null;
let myPlayerId = null;
let latestState = null;
let toastTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 3400);
}

function connectSocket() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}`);

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.type === 'welcome') {
      myPlayerId = msg.playerId;
    } else if (msg.type === 'joined') {
      lobbyView.classList.add('hidden');
      tableView.classList.remove('hidden');
      const url = new URL(location.href);
      url.searchParams.set('room', msg.roomCode);
      history.replaceState(null, '', url.toString());
    } else if (msg.type === 'left_room') {
      latestState = null;
      tableView.classList.add('hidden');
      lobbyView.classList.remove('hidden');
      const url = new URL(location.href);
      url.searchParams.delete('room');
      history.replaceState(null, '', url.toString());
    } else if (msg.type === 'state') {
      latestState = msg.state;
      renderTable(latestState);
    } else if (msg.type === 'error') {
      showToast(msg.message);
    }
  });

  ws.addEventListener('close', () => {
    showToast('Disconnected from server. Refresh to reconnect.');
  });
}

function sendAction(type, payload = {}) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    showToast('Connecting to server...');
    return;
  }
  ws.send(JSON.stringify({ type, ...payload }));
}

// Pre-fill room code from ?room=CODE
const initialRoom = new URLSearchParams(location.search).get('room');
if (initialRoom) {
  el('join-room-code').value = initialRoom.toUpperCase().slice(0, 6);
}

// Lobby forms
el('create-form').addEventListener('submit', (e) => {
  e.preventDefault();
  sendAction('create_room', {
    playerName: el('create-player-name').value.trim(),
    roomName: el('create-room-name').value.trim(),
    startingTokens: Number(el('create-tokens').value),
    bootAmount: Number(el('create-boot').value),
    maxChaal: Number(el('create-max-chaal').value),
    allowSelfTopUp: el('create-self-topup').checked,
  });
});

el('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  sendAction('join_room', {
    playerName: el('join-player-name').value.trim(),
    roomCode: el('join-room-code').value.trim().toUpperCase(),
  });
});

// Top bar actions
el('copy-invite-btn').addEventListener('click', async () => {
  if (!latestState) return;
  let shareUrl = `${location.origin}/?room=${latestState.code}`;
  try {
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      const res = await fetch('/api/server-info');
      const info = await res.json();
      if (info.lanUrls?.length > 0) {
        shareUrl = `${info.lanUrls[0]}/?room=${latestState.code}`;
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    showToast(`Copied invite link: ${shareUrl}`);
  } catch {
    showToast(`Room Code: ${latestState.code}`);
  }
});

el('open-bank-btn').addEventListener('click', () => {
  if (!latestState) return;
  const isHost = latestState.hostId === myPlayerId;
  el('self-topup-box').classList.toggle('hidden', !latestState.config.allowSelfTopUp && !isHost);
  el('host-grant-box').classList.toggle('hidden', !isHost);

  const select = el('grant-player-select');
  select.replaceChildren();
  for (const p of latestState.players) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.tokens} tokens)`;
    select.appendChild(opt);
  }
  bankDialog.showModal();
});

document.querySelectorAll('.quick-topup').forEach((btn) => {
  btn.addEventListener('click', () => {
    sendAction('top_up', { amount: Number(btn.dataset.amount) });
    bankDialog.close();
  });
});

el('grant-form').addEventListener('submit', (e) => {
  e.preventDefault();
  sendAction('top_up', {
    targetPlayerId: el('grant-player-select').value,
    amount: Number(el('grant-amount').value),
  });
  bankDialog.close();
});

el('open-ledger-btn').addEventListener('click', () => {
  if (!latestState) return;
  renderLedgerDialog(latestState);
  ledgerDialog.showModal();
});

el('open-rules-btn').addEventListener('click', () => rulesDialog.showModal());
el('leave-room-btn').addEventListener('click', () => sendAction('leave_room'));

// Host & game controls
el('deal-btn').addEventListener('click', () => sendAction('start_hand'));
el('add-bot-btn').addEventListener('click', () => sendAction('add_bot'));
el('btn-see').addEventListener('click', () => sendAction('see_cards'));
el('btn-pack').addEventListener('click', () => sendAction('pack'));
el('btn-bet').addEventListener('click', () => sendAction('bet', { isRaise: false }));
el('btn-raise').addEventListener('click', () => sendAction('bet', { isRaise: true }));
el('btn-sideshow').addEventListener('click', () => sendAction('side_show'));
el('btn-show').addEventListener('click', () => sendAction('call_show'));

el('sideshow-accept-btn').addEventListener('click', () => {
  sendAction('respond_side_show', { accept: true });
  sideshowDialog.close();
});
el('sideshow-decline-btn').addEventListener('click', () => {
  sendAction('respond_side_show', { accept: false });
  sideshowDialog.close();
});

function createCardElement(card) {
  const div = document.createElement('div');
  if (!card) {
    div.className = 'playing-card back';
    div.setAttribute('aria-label', 'Face-down card');
    return div;
  }
  const isRed = RED_SUITS.has(card.suit);
  div.className = `playing-card${isRed ? ' red' : ''}`;
  const rankSpan = document.createElement('span');
  rankSpan.textContent = formatRank(card.rank);
  const suitSpan = document.createElement('span');
  suitSpan.className = 'card-suit';
  suitSpan.textContent = SUIT_SYMBOLS[card.suit] || card.suit;
  div.append(rankSpan, suitSpan);
  return div;
}

function renderTable(state) {
  el('table-room-name').textContent = state.name;
  el('table-room-code').textContent = state.code;
  el('round-badge').textContent = `Round #${state.roundNumber}`;
  el('pot-amount').textContent = state.pot.toLocaleString();
  el('stake-amount').textContent = state.currentStake.toLocaleString();
  el('action-ticker').textContent = state.lastActionText;

  const isHost = state.hostId === myPlayerId;
  const canDeal = state.phase !== 'playing' && state.players.length >= 2 && (isHost || state.phase === 'showdown');
  el('deal-btn').classList.toggle('hidden', !canDeal);
  el('deal-btn').textContent = state.roundNumber === 0 ? 'Deal First Hand' : 'Deal Next Hand';
  el('add-bot-btn').classList.toggle('hidden', !isHost || state.players.length >= 6 || state.phase === 'playing');

  const winnerIds = new Set((state.winners || []).map((w) => w.playerId));
  const seatsGrid = el('seats-grid');
  seatsGrid.replaceChildren();

  for (const p of state.players) {
    const seat = document.createElement('article');
    seat.className = 'seat-card';
    if (p.id === state.turnPlayerId && state.phase === 'playing') seat.classList.add('is-turn');
    if (winnerIds.has(p.id)) seat.classList.add('is-winner');
    if (p.packed && state.phase === 'playing') seat.classList.add('is-packed');

    const header = document.createElement('div');
    header.className = 'seat-header';

    const nameEl = document.createElement('div');
    nameEl.className = 'seat-name';
    nameEl.textContent = p.id === myPlayerId ? `${p.name} (You)` : p.name;
    if (p.id === state.hostId) {
      const hostBadge = document.createElement('span');
      hostBadge.className = 'badge';
      hostBadge.textContent = 'HOST';
      nameEl.appendChild(hostBadge);
    }
    if (p.id === state.dealerId) {
      const dBadge = document.createElement('span');
      dBadge.className = 'badge badge-dealer';
      dBadge.textContent = 'D';
      nameEl.appendChild(dBadge);
    }

    const statusBadge = document.createElement('span');
    if (winnerIds.has(p.id)) {
      statusBadge.className = 'badge badge-win';
      statusBadge.textContent = 'WINNER';
    } else if (!p.inHand && state.phase !== 'waiting') {
      statusBadge.className = 'badge';
      statusBadge.textContent = 'SITTING OUT';
    } else if (p.packed && state.phase === 'playing') {
      statusBadge.className = 'badge badge-packed';
      statusBadge.textContent = 'PACKED';
    } else if (state.phase === 'playing') {
      statusBadge.className = `badge ${p.seen ? 'badge-seen' : 'badge-blind'}`;
      statusBadge.textContent = p.seen ? 'SEEN' : 'BLIND';
    } else {
      statusBadge.className = 'badge';
      statusBadge.textContent = 'READY';
    }

    header.append(nameEl, statusBadge);

    const tokensRow = document.createElement('div');
    tokensRow.className = 'seat-tokens';
    const balSpan = document.createElement('span');
    balSpan.innerHTML = 'Tokens: <strong></strong>';
    balSpan.querySelector('strong').textContent = p.tokens.toLocaleString();
    const betSpan = document.createElement('span');
    betSpan.textContent = p.currentBet > 0 ? `In Pot: ${p.currentBet}` : '';
    tokensRow.append(balSpan, betSpan);

    const cardsRow = document.createElement('div');
    cardsRow.className = 'cards-row';
    if (p.cards && p.cards.length === 3) {
      for (const card of p.cards) cardsRow.appendChild(createCardElement(card));
    } else if (p.inHand && !p.packed && state.phase === 'playing') {
      for (let i = 0; i < 3; i++) cardsRow.appendChild(createCardElement(null));
    }

    seat.append(header, tokensRow, cardsRow);

    if (p.handEval) {
      const evalEl = document.createElement('div');
      evalEl.className = 'hand-eval-label';
      evalEl.textContent = p.handEval.label;
      seat.appendChild(evalEl);
    }

    seatsGrid.appendChild(seat);
  }

  // Update bottom dock
  const me = state.players.find((p) => p.id === myPlayerId);
  el('my-tokens').textContent = me ? me.tokens.toLocaleString() : '0';

  const act = state.myActions || {};
  const betWord = me?.seen ? 'Chaal' : 'Blind';
  const callAmt = act.betCosts?.callAmount ?? state.currentStake;
  const raiseAmt = act.betCosts?.raiseAmount;

  el('btn-see').disabled = !act.canSee;
  el('btn-pack').disabled = !act.isTurn;
  el('btn-bet').disabled = !act.isTurn;
  el('btn-bet').textContent = `${betWord} (${callAmt})`;

  el('btn-raise').disabled = !act.isTurn || !raiseAmt;
  el('btn-raise').textContent = raiseAmt ? `Raise 2x (${raiseAmt})` : 'Max Reached';

  el('btn-sideshow').disabled = !act.canSideShow;
  el('btn-show').disabled = !act.canShow;

  // Side show prompt
  if (act.mustRespondSideShow && !sideshowDialog.open) {
    el('sideshow-message').textContent = `${state.pendingSideShow.requesterName} wants a Side Show with you. Accept to compare cards privately?`;
    sideshowDialog.showModal();
  } else if (!act.mustRespondSideShow && sideshowDialog.open) {
    sideshowDialog.close();
  }
}

function renderLedgerDialog(state) {
  const tbody = el('settlement-tbody');
  tbody.replaceChildren();
  for (const p of state.players) {
    const tr = document.createElement('tr');
    const netClass = p.netTokens > 0 ? 'net-pos' : p.netTokens < 0 ? 'net-neg' : '';
    const netStr = p.netTokens > 0 ? `+${p.netTokens}` : String(p.netTokens);
    tr.innerHTML = `<td></td><td></td><td></td><td class="${netClass}"></td>`;
    tr.children[0].textContent = p.name;
    tr.children[1].textContent = p.totalBuyIn.toLocaleString();
    tr.children[2].textContent = p.tokens.toLocaleString();
    tr.children[3].textContent = netStr;
    tbody.appendChild(tr);
  }

  const list = el('ledger-list');
  list.replaceChildren();
  for (const entry of state.ledger) {
    const li = document.createElement('li');
    const left = document.createElement('span');
    left.textContent = `${entry.playerName}: ${entry.note}`;
    const right = document.createElement('strong');
    right.className = entry.amount >= 0 ? 'net-pos' : 'net-neg';
    right.textContent = entry.amount >= 0 ? `+${entry.amount}` : String(entry.amount);
    li.append(left, right);
    list.appendChild(li);
  }
}

connectSocket();
