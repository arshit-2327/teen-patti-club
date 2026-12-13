import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Coins,
  Crown,
  Eye,
  LogOut,
  Play,
  ScrollText,
  Settings,
  Trophy,
  Wifi,
  WifiOff,
  Clock,
  BookOpen,
  Sparkles,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { PlayingCard } from '../components/PlayingCard';
import {
  LedgerModal,
  RulesModal,
  SettingsModal,
  TokenBankModal,
} from '../components/Modals';
import type { PlayerView } from '../types/game';

interface SeatSlot {
  left: string;
  top: string;
  cardsSide: 'right' | 'left' | 'top';
}

/**
 * Computes clockwise oval seat positions starting with index 0 at bottom-center (local player).
 * Supports 2 to 8 players cleanly without overlapping inside a landscape oval table.
 */
function getOvalSeatSlots(count: number): SeatSlot[] {
  const presets: Record<number, SeatSlot[]> = {
    2: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '50%', top: '6%', cardsSide: 'right' },
    ],
    3: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '16%', top: '24%', cardsSide: 'right' },
      { left: '84%', top: '24%', cardsSide: 'left' },
    ],
    4: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '8%', top: '50%', cardsSide: 'right' },
      { left: '50%', top: '6%', cardsSide: 'right' },
      { left: '92%', top: '50%', cardsSide: 'left' },
    ],
    5: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '8%', top: '56%', cardsSide: 'right' },
      { left: '24%', top: '10%', cardsSide: 'right' },
      { left: '76%', top: '10%', cardsSide: 'left' },
      { left: '92%', top: '56%', cardsSide: 'left' },
    ],
    6: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '10%', top: '68%', cardsSide: 'right' },
      { left: '14%', top: '18%', cardsSide: 'right' },
      { left: '50%', top: '5%', cardsSide: 'right' },
      { left: '86%', top: '18%', cardsSide: 'left' },
      { left: '90%', top: '68%', cardsSide: 'left' },
    ],
    7: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '12%', top: '74%', cardsSide: 'right' },
      { left: '7%', top: '34%', cardsSide: 'right' },
      { left: '30%', top: '7%', cardsSide: 'right' },
      { left: '70%', top: '7%', cardsSide: 'left' },
      { left: '93%', top: '34%', cardsSide: 'left' },
      { left: '88%', top: '74%', cardsSide: 'left' },
    ],
    8: [
      { left: '50%', top: '92%', cardsSide: 'right' },
      { left: '16%', top: '82%', cardsSide: 'right' },
      { left: '6%', top: '46%', cardsSide: 'right' },
      { left: '20%', top: '12%', cardsSide: 'right' },
      { left: '50%', top: '5%', cardsSide: 'right' },
      { left: '80%', top: '12%', cardsSide: 'left' },
      { left: '94%', top: '46%', cardsSide: 'left' },
      { left: '84%', top: '82%', cardsSide: 'left' },
    ],
  };

  if (presets[count]) return presets[count];
  return presets[8].slice(0, count);
}

export function GameTablePage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const {
    credentials,
    roomState,
    connectionStatus,
    kickedReason,
    clearKicked,
    sendAction,
    animationsEnabled,
  } = useGameStore();

  const [bankOpen, setBankOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!credentials && !kickedReason) {
      navigate(code ? `/?room=${code}` : '/');
    }
  }, [credentials, kickedReason, code, navigate]);

  useEffect(() => {
    if (!roomState?.turnDeadline || roomState.phase !== 'PLAYING') {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((new Date(roomState.turnDeadline!).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [roomState?.turnDeadline, roomState?.phase]);

  // Rotate player list so local user is always seated at bottom-center (slot 0)
  const orderedSeats = useMemo(() => {
    if (!roomState || !credentials) return [];
    const players = roomState.players;
    if (players.length === 0) return [];
    const myIdx = players.findIndex((p) => p.id === credentials.playerId);
    const start = myIdx >= 0 ? myIdx : 0;
    const rotated: { player: PlayerView; originalIdx: number }[] = [];
    for (let i = 0; i < players.length; i++) {
      const idx = (start + i) % players.length;
      rotated.push({ player: players[idx], originalIdx: idx });
    }
    return rotated;
  }, [roomState, credentials]);

  if (kickedReason) {
    return (
      <div className="h-dvh casino-backdrop flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-[#1a0c1e]/95 p-6 text-center shadow-2xl">
          <h1 className="font-display text-xl font-bold text-white mb-2">Removed from Table</h1>
          <p className="text-sm text-stone-300 mb-5">{kickedReason}</p>
          <button
            onClick={() => {
              clearKicked();
              navigate('/');
            }}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-stone-950 font-bold text-sm cursor-pointer"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  if (!roomState || !credentials) {
    return (
      <div className="h-dvh casino-backdrop flex items-center justify-center">
        <div className="animate-pulse font-display text-amber-300 font-bold tracking-wider">
          Entering Royal Table...
        </div>
      </div>
    );
  }

  const me = roomState.players.find((p) => p.id === credentials.playerId);
  const act = roomState.myActions;
  const winnerIds = new Set(roomState.winners.map((w) => w.playerId));
  const isHost = roomState.hostId === credentials.playerId;

  const betWord = me?.seen ? 'Chaal' : 'Blind';
  const callAmt = act?.betCosts?.callAmount ?? roomState.currentStake;
  const raiseAmt = act?.betCosts?.raiseAmount ?? null;
  const slots = getOvalSeatSlots(orderedSeats.length);

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col casino-backdrop select-none">
      {/* COMPACT TOP HUD BAR */}
      <header className="shrink-0 px-2.5 sm:px-5 py-1.5 sm:py-2 border-b border-amber-400/20 bg-[#120820]/90 backdrop-blur-md flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="font-display font-black text-amber-300 text-xs sm:text-sm tracking-wider truncate">
            {roomState.name}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-mono-num font-bold bg-amber-400/15 border border-amber-400/40 text-amber-200 shrink-0">
            {roomState.code}
          </span>
          <span className="hidden xs:inline-flex px-2 py-0.5 rounded-full text-[10px] sm:text-xs bg-white/5 text-stone-300 shrink-0">
            R#{roomState.roundNumber}
          </span>
          {roomState.spectator && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 border border-sky-400/40 text-sky-300 shrink-0">
              Spectator
            </span>
          )}
          {roomState.spectatorCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/5 text-stone-300 shrink-0">
              👁 {roomState.spectatorCount}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[10px] text-stone-400 shrink-0">
            {connectionStatus === 'connected' ? (
              <Wifi className="w-3 h-3 text-emerald-400" />
            ) : (
              <WifiOff className="w-3 h-3 text-rose-400" />
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {roomState.config.allowSelfTopUp && !roomState.spectator && (
            <button
              onClick={() => setBankOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 text-stone-950 font-extrabold text-[11px] shadow cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bank</span>
            </button>
          )}
          <button
            onClick={() => setActivityOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
              activityOpen
                ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                : 'bg-white/5 hover:bg-white/10 text-stone-200'
            }`}
            title="Live Activity"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden md:inline">Activity</span>
          </button>
          <button
            onClick={() => setLedgerOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-stone-200 cursor-pointer"
            title="Stats & Ledger"
          >
            <ScrollText className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden md:inline">Stats</span>
          </button>
          <button
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-stone-200 cursor-pointer"
            title="Rules"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Rules</span>
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-stone-300 cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              sendAction('LEAVE_ROOM');
              navigate('/');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 text-[11px] font-semibold cursor-pointer"
            title="Leave Table"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* MAIN OVAL CASINO STAGE (fits 100% inside remaining viewport height, zero scroll) */}
      <main className="flex-1 min-h-0 relative flex items-center justify-center px-3 sm:px-10 py-3 sm:py-5">
        <div className="relative w-full max-w-5xl h-full max-h-[540px] flex items-center justify-center">
          {/* OVAL WOOD & GOLD RAIL + EMERALD FELT */}
          <div className="w-[92%] h-[82%] sm:w-[88%] sm:h-[80%] casino-rail rounded-[999px] p-2.5 sm:p-4 relative flex items-center justify-center">
            <div className="w-full h-full felt-surface rounded-[999px] relative flex flex-col items-center justify-center px-6 text-center overflow-hidden">
              {/* Table Stakes & Watermark */}
              <div className="text-[9px] sm:text-[11px] text-emerald-100/60 font-medium tracking-wide mb-0.5">
                Boot {roomState.config.bootAmount} • Max Chaal {roomState.config.maxChaal} • Pot Limit{' '}
                {roomState.config.potLimit}
              </div>
              <div className="font-display text-sm sm:text-2xl font-black tracking-[0.28em] text-emerald-200/20 uppercase pointer-events-none">
                3 PATTI CLUB
              </div>

              {/* CENTER POT DISPLAY */}
              <motion.div
                key={roomState.pot}
                initial={animationsEnabled ? { scale: 0.9 } : false}
                animate={{ scale: 1 }}
                className="mt-1 px-4 sm:px-6 py-1.5 sm:py-2 rounded-2xl bg-black/55 border border-amber-400/50 shadow-[0_8px_24px_rgba(0,0,0,0.55)] flex items-center gap-2.5"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-stone-950 flex items-center justify-center shadow">
                  <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="text-left">
                  <div className="text-[9px] uppercase tracking-[0.2em] text-amber-300 font-bold leading-none">
                    Total Pot
                  </div>
                  <div className="font-mono-num text-base sm:text-2xl font-black text-white leading-tight">
                    {roomState.pot.toLocaleString()}
                  </div>
                </div>
                <div className="hidden sm:block pl-2 border-l border-white/15 text-left">
                  <div className="text-[9px] uppercase tracking-wider text-stone-400 leading-none">Blind</div>
                  <div className="font-mono-num text-xs font-bold text-amber-300">
                    {roomState.currentStake.toLocaleString()}
                  </div>
                </div>
              </motion.div>

              {/* LIVE STATUS & TIMER PILL */}
              <div className="mt-1.5 flex items-center justify-center gap-1.5 max-w-[85%]">
                <span className="px-2.5 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] sm:text-xs text-stone-200 truncate">
                  {roomState.lastActionText}
                </span>
                {secondsLeft !== null && roomState.phase === 'PLAYING' && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-mono-num font-bold border shrink-0 ${
                      secondsLeft <= 8
                        ? 'bg-rose-950/90 border-rose-400 text-rose-200 animate-pulse'
                        : 'bg-black/50 border-amber-400/40 text-amber-300'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {secondsLeft}s
                  </span>
                )}
              </div>

              {/* SHOWDOWN WINNER OVERLAY */}
              <AnimatePresence>
                {roomState.phase === 'SHOWDOWN' && roomState.winners.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-2 px-3.5 sm:px-5 py-2 rounded-2xl bg-gradient-to-r from-[#24123a]/95 via-[#0f3d28]/95 to-[#24123a]/95 border border-amber-400/80 shadow-2xl flex flex-wrap items-center justify-center gap-2.5 z-20"
                  >
                    <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
                    <div className="text-left">
                      <div className="text-[9px] uppercase tracking-widest text-amber-300 font-bold">
                        Winner{roomState.winners.length > 1 ? 's' : ''}
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold text-white">
                        {roomState.winners
                          .map((w) => `${w.playerName} (+${w.amount.toLocaleString()}${w.hand ? ` • ${w.hand.label}` : ''})`)
                          .join(' & ')}
                      </div>
                    </div>
                    {(isHost || roomState.phase === 'SHOWDOWN') && (
                      <button
                        onClick={() => sendAction('START_HAND')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-stone-950 font-extrabold text-xs shadow cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Deal Next
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* SEATS ARRANGED AROUND THE OVAL */}
          {orderedSeats.map(({ player: p, originalIdx }, visualIdx) => {
            const slot = slots[visualIdx] ?? slots[0];
            const isMe = p.id === credentials.playerId;
            const isTurn = roomState.phase === 'PLAYING' && p.id === roomState.turnPlayerId;
            const isWinner = winnerIds.has(p.id);
            const isDealer = p.id === roomState.dealerId;

            return (
              <div
                key={p.id}
                style={{ left: slot.left, top: slot.top }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-1.5 sm:gap-2 ${
                  slot.cardsSide === 'left' ? 'flex-row-reverse' : 'flex-row'
                } ${p.packed && roomState.phase === 'PLAYING' ? 'opacity-50' : ''}`}
              >
                {/* PLAYER AVATAR + NAMEPLATE */}
                <div className="flex flex-col items-center">
                  {/* Status pill above avatar */}
                  <span
                    className={`mb-0.5 px-1.5 py-[1px] rounded-full text-[9px] font-extrabold uppercase tracking-wider shadow ${
                      isWinner
                        ? 'bg-emerald-400 text-stone-950'
                        : !p.inHand && roomState.phase !== 'WAITING'
                        ? 'bg-stone-700 text-stone-300'
                        : p.packed
                        ? 'bg-rose-600 text-white'
                        : p.seen
                        ? 'bg-emerald-500 text-stone-950'
                        : 'bg-sky-500 text-white'
                    }`}
                  >
                    {isWinner
                      ? 'WINNER'
                      : !p.inHand
                      ? 'SITTING'
                      : p.packed
                      ? 'PACKED'
                      : p.seen
                      ? 'SEEN'
                      : 'BLIND'}
                  </span>

                  {/* Circular Avatar */}
                  <div
                    className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-lg sm:text-xl bg-gradient-to-b from-[#25133d] to-[#120820] border-2 shadow-xl transition-all ${
                      isWinner
                        ? 'border-emerald-400 ring-4 ring-emerald-400/35'
                        : isTurn
                        ? 'border-amber-300 ring-4 ring-amber-400/40 scale-105'
                        : 'border-amber-400/40'
                    }`}
                  >
                    {p.avatar}
                    {isDealer && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black flex items-center justify-center shadow">
                        D
                      </span>
                    )}
                    {p.id === roomState.hostId && (
                      <Crown className="absolute -top-1.5 -left-1 w-3.5 h-3.5 text-amber-300 drop-shadow" />
                    )}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#120820] ${
                        p.connected ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    />
                  </div>

                  {/* Name & Token Plate */}
                  <div className="-mt-1.5 px-2 py-0.5 rounded-lg bg-[#120820]/95 border border-amber-400/35 text-center shadow-lg min-w-[74px] sm:min-w-[88px]">
                    <div className="text-[10px] sm:text-[11px] font-bold text-white truncate max-w-[82px]">
                      {isMe ? 'You' : p.name}
                    </div>
                    <div className="font-mono-num text-[9px] sm:text-[10px] font-bold text-amber-300 leading-tight">
                      {p.tokens.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* PLAYER CARDS + HAND RANK BADGE */}
                <div className="flex flex-col items-center">
                  <div className="flex items-center -space-x-2 sm:-space-x-1.5">
                    {p.cards && p.cards.length === 3
                      ? p.cards.map((card, i) => (
                          <PlayingCard
                            key={`${card.rank}-${card.suit}-${i}`}
                            card={card}
                            index={i}
                            size={isMe ? 'md' : 'sm'}
                            highlighted={isWinner}
                          />
                        ))
                      : p.inHand &&
                        !p.packed &&
                        roomState.phase === 'PLAYING' &&
                        [0, 1, 2].map((i) => (
                          <PlayingCard
                            key={`back-${p.id}-${i}`}
                            card={null}
                            index={i}
                            size={isMe ? 'sm' : 'xs'}
                            dealDelay={originalIdx * 0.06}
                          />
                        ))}
                  </div>

                  {p.handEval && (
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 text-stone-950 text-[9px] sm:text-[10px] font-black tracking-wide shadow flex items-center gap-1 whitespace-nowrap">
                      <Sparkles className="w-2.5 h-2.5" />
                      {p.handEval.label}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* FLOATING LIVE ACTIVITY DRAWER */}
        <AnimatePresence>
          {activityOpen && (
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              className="absolute right-3 top-3 bottom-3 w-72 max-w-[85vw] rounded-2xl border border-amber-400/30 bg-[#120820]/95 backdrop-blur-md p-3.5 shadow-2xl z-30 flex flex-col"
            >
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" /> Live Activity Feed
                </h3>
                <button
                  onClick={() => setActivityOpen(false)}
                  className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-1.5 mt-2 text-xs text-stone-200">
                {roomState.activityLog.map((a) => (
                  <div key={a.id} className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] flex items-start justify-between gap-2">
                    <span>{a.message}</span>
                    <span className="text-[9px] text-amber-300/70 shrink-0 uppercase">{a.category}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* BOTTOM CASINO ACTION BAR (single compact row, zero scroll) */}
      <footer className="shrink-0 px-3 sm:px-6 py-2 border-t border-amber-400/20 bg-[#120820]/95 backdrop-blur-md flex items-center justify-between gap-2 z-30">
        {roomState.spectator ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <Eye className="w-4 h-4" />
            Spectating ({roomState.players.length}/{roomState.config.maxPlayers} players)
          </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[9px] uppercase tracking-wider text-stone-400 leading-none">
                {act?.isTurn ? 'Your Turn' : 'Balance'}
              </div>
              <div className="font-mono-num text-sm sm:text-base font-black text-amber-300 leading-tight">
                {me ? me.tokens.toLocaleString() : '0'}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2.5 overflow-x-auto">
          {act?.canSee && (
            <button
              onClick={() => sendAction('SEE_CARDS')}
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-stone-950 font-extrabold text-xs sm:text-sm shadow-[0_4px_0_#92400e] active:translate-y-[1px] cursor-pointer shrink-0"
            >
              <Eye className="w-4 h-4" />
              See Cards
            </button>
          )}

          {act?.isTurn && (
            <>
              <button
                onClick={() => sendAction('PACK')}
                className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-5 rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white font-extrabold text-xs sm:text-sm shadow-[0_4px_0_#881337] active:translate-y-[1px] cursor-pointer shrink-0"
              >
                PACK
              </button>

              {act.canSideShow && (
                <button
                  onClick={() => sendAction('SIDE_SHOW')}
                  className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-5 rounded-xl bg-gradient-to-b from-blue-500 to-blue-700 hover:from-blue-400 hover:to-blue-600 text-white font-extrabold text-xs sm:text-sm shadow-[0_4px_0_#1e3a8a] active:translate-y-[1px] cursor-pointer shrink-0"
                >
                  SIDE SHOW
                </button>
              )}

              <button
                onClick={() => sendAction('BET', { isRaise: false })}
                className="min-h-[40px] sm:min-h-[44px] px-4 sm:px-6 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-stone-950 font-black text-xs sm:text-sm shadow-[0_4px_0_#065f46] active:translate-y-[1px] cursor-pointer shrink-0"
              >
                {betWord.toUpperCase()} ({callAmt.toLocaleString()})
              </button>

              {raiseAmt !== null && (
                <button
                  onClick={() => sendAction('BET', { isRaise: true })}
                  className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-5 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-600 hover:from-cyan-300 hover:to-sky-500 text-stone-950 font-black text-xs sm:text-sm shadow-[0_4px_0_#0369a1] active:translate-y-[1px] cursor-pointer shrink-0"
                >
                  2X ({raiseAmt.toLocaleString()})
                </button>
              )}

              {act.canShow && (
                <button
                  onClick={() => sendAction('CALL_SHOW')}
                  className="min-h-[40px] sm:min-h-[44px] px-4 sm:px-6 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-stone-950 font-black text-xs sm:text-sm shadow-[0_4px_0_#92400e] active:translate-y-[1px] cursor-pointer shrink-0"
                >
                  SHOW ({callAmt.toLocaleString()})
                </button>
              )}
            </>
          )}

          {!roomState.spectator && !act?.isTurn && !act?.canSee && roomState.phase === 'PLAYING' && (
            <span className="text-[11px] sm:text-xs text-stone-300/80 italic px-2">
              {me?.packed ? 'Packed — watching hand...' : 'Waiting for turn...'}
            </span>
          )}
        </div>
      </footer>

      <TokenBankModal open={bankOpen} onClose={() => setBankOpen(false)} state={roomState} myId={credentials.playerId} />
      <LedgerModal open={ledgerOpen} onClose={() => setLedgerOpen(false)} state={roomState} />
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
