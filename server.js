import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { randomInt, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { TeenPattiRoom, evaluateHand } from './gameEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

function getLanUrls() {
  const nets = os.networkInterfaces();
  const urls = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${PORT}`);
      }
    }
  }
  return urls;
}

app.get('/api/server-info', (_req, res) => {
  res.json({ port: PORT, lanUrls: getLanUrls() });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

/** @type {Map<string, TeenPattiRoom>} */
const rooms = new Map();
/** @type {Map<import('ws').WebSocket, { playerId: string, roomCode: string | null }>} */
const clients = new Map();

const BOT_NAMES = ['Priya (Bot)', 'Kabir (Bot)', 'Riya (Bot)', 'Vikram (Bot)', 'Meera (Bot)'];

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[randomInt(0, chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendJson(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room) {
  for (const [ws, meta] of clients.entries()) {
    if (meta.roomCode === room.code) {
      sendJson(ws, {
        type: 'state',
        state: room.getPublicStateFor(meta.playerId),
      });
    }
  }
  scheduleBotTurn(room);
}

function scheduleBotTurn(room) {
  if (room.phase !== 'playing') return;

  // Handle pending side show targeted at a bot
  if (room.pendingSideShow) {
    const target = room.players.find((p) => p.id === room.pendingSideShow.targetId);
    if (target?.isBot) {
      setTimeout(() => {
        if (room.phase !== 'playing' || !room.pendingSideShow || room.pendingSideShow.targetId !== target.id) {
          return;
        }
        try {
          const hand = evaluateHand(target.cards);
          const accept = hand.category >= 2 || randomInt(0, 10) < 6;
          room.respondSideShow(target.id, accept);
          broadcastRoom(room);
        } catch {
          // ignore stale bot action
        }
      }, 950);
    }
    return;
  }

  const turnPlayer = room.players[room.turnIndex];
  if (!turnPlayer || !turnPlayer.isBot) return;

  setTimeout(() => {
    if (room.phase !== 'playing' || room.pendingSideShow) return;
    if (room.players[room.turnIndex]?.id !== turnPlayer.id) return;

    try {
      // Bot auto-tops up in friendly mode if low on tokens
      const costs = room.getBetCosts(turnPlayer);
      if (turnPlayer.tokens < costs.callAmount) {
        room.topUpTokens(room.hostId, turnPlayer.id, room.config.startingTokens);
      }

      if (!turnPlayer.seen && randomInt(0, 10) < 4 && room.currentStake <= room.config.bootAmount * 4) {
        // Play blind occasionally
        const shouldRaise = costs.raiseAmount && randomInt(0, 10) < 2 && turnPlayer.tokens >= costs.raiseAmount;
        room.bet(turnPlayer.id, Boolean(shouldRaise));
      } else {
        if (!turnPlayer.seen) {
          room.seeCards(turnPlayer.id);
        }
        const hand = evaluateHand(turnPlayer.cards);
        const updatedCosts = room.getBetCosts(turnPlayer);
        const activeCount = room.getActivePlayers().length;

        if (activeCount === 2 && hand.category >= 2 && randomInt(0, 10) < 4 && turnPlayer.tokens >= updatedCosts.callAmount) {
          room.callShow(turnPlayer.id);
        } else if (hand.category === 1 && updatedCosts.callAmount > room.config.bootAmount * 8 && randomInt(0, 10) < 6) {
          room.pack(turnPlayer.id);
        } else if (hand.category >= 3 && updatedCosts.raiseAmount && randomInt(0, 10) < 4 && turnPlayer.tokens >= updatedCosts.raiseAmount) {
          room.bet(turnPlayer.id, true);
        } else {
          room.bet(turnPlayer.id, false);
        }
      }
      broadcastRoom(room);
    } catch {
      try {
        room.pack(turnPlayer.id);
        broadcastRoom(room);
      } catch {
        // ignore
      }
    }
  }, 950);
}

wss.on('connection', (ws) => {
  const playerId = randomUUID();
  clients.set(ws, { playerId, roomCode: null });

  sendJson(ws, { type: 'welcome', playerId });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      sendJson(ws, { type: 'error', message: 'Invalid JSON payload' });
      return;
    }

    const meta = clients.get(ws);
    if (!meta) return;

    try {
      if (msg.type === 'create_room') {
        const code = generateRoomCode();
        const room = new TeenPattiRoom({
          code,
          name: msg.roomName || 'Friendly 3 Patti Table',
          hostId: meta.playerId,
          config: {
            startingTokens: msg.startingTokens,
            bootAmount: msg.bootAmount,
            maxChaal: msg.maxChaal,
            allowSelfTopUp: msg.allowSelfTopUp !== false,
          },
        });
        room.addPlayer({ id: meta.playerId, name: msg.playerName || 'Host' });
        rooms.set(code, room);
        meta.roomCode = code;
        sendJson(ws, { type: 'joined', roomCode: code, playerId: meta.playerId });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'join_room') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          throw new Error(`Room "${code}" not found`);
        }
        room.addPlayer({ id: meta.playerId, name: msg.playerName || 'Player' });
        meta.roomCode = code;
        sendJson(ws, { type: 'joined', roomCode: code, playerId: meta.playerId });
        broadcastRoom(room);
        return;
      }

      const room = meta.roomCode ? rooms.get(meta.roomCode) : null;
      if (!room) {
        throw new Error('Join or create a room first');
      }

      switch (msg.type) {
        case 'add_bot': {
          if (room.hostId !== meta.playerId) {
            throw new Error('Only the host can add a practice bot');
          }
          const used = new Set(room.players.map((p) => p.name));
          const botName = BOT_NAMES.find((n) => !used.has(n)) || `Bot ${room.players.length + 1}`;
          room.addPlayer({ id: `bot-${randomUUID().slice(0, 6)}`, name: botName, isBot: true });
          break;
        }
        case 'remove_player': {
          if (room.hostId !== meta.playerId && msg.targetPlayerId !== meta.playerId) {
            throw new Error('Only the host can remove other players');
          }
          room.removePlayer(msg.targetPlayerId);
          break;
        }
        case 'start_hand':
          room.startHand(meta.playerId);
          break;
        case 'see_cards':
          room.seeCards(meta.playerId);
          break;
        case 'bet':
          room.bet(meta.playerId, Boolean(msg.isRaise));
          break;
        case 'pack':
          room.pack(meta.playerId);
          break;
        case 'side_show':
          room.requestSideShow(meta.playerId);
          break;
        case 'respond_side_show':
          room.respondSideShow(meta.playerId, Boolean(msg.accept));
          break;
        case 'call_show':
          room.callShow(meta.playerId);
          break;
        case 'top_up':
          room.topUpTokens(meta.playerId, msg.targetPlayerId || meta.playerId, msg.amount);
          break;
        case 'leave_room':
          room.removePlayer(meta.playerId);
          meta.roomCode = null;
          if (room.players.filter((p) => !p.isBot).length === 0) {
            rooms.delete(room.code);
          } else {
            broadcastRoom(room);
          }
          sendJson(ws, { type: 'left_room' });
          return;
        default:
          throw new Error(`Unknown action: ${msg.type}`);
      }

      broadcastRoom(room);
    } catch (err) {
      sendJson(ws, { type: 'error', message: err.message });
    }
  });

  ws.on('close', () => {
    const meta = clients.get(ws);
    clients.delete(ws);
    if (!meta?.roomCode) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;

    room.removePlayer(meta.playerId);
    if (room.players.filter((p) => !p.isBot).length === 0) {
      rooms.delete(room.code);
    } else {
      broadcastRoom(room);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`3 Patti Club server running at http://localhost:${PORT}`);
  const lans = getLanUrls();
  if (lans.length > 0) {
    console.log(`Share with friends on your Wi-Fi: ${lans.join(', ')}`);
  }
});
