import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { PlayingCard } from '../components/PlayingCard';
import { HandRankVisualizer } from '../components/HandRankVisualizer';
import {
  LedgerModal,
  RulesModal,
  SettingsModal,
  TokenBankModal,
} from '../components/Modals';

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

  if (kickedReason) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-[#120b0d] p-7 text-center">
          <h1 className="text-xl font-bold text-white mb-2">Removed from Table</h1>
          <p className="text-sm text-stone-300 mb-6">{kickedReason}</p>
          <button
            onClick={() => {
              clearKicked();
              navigate('/');
            }}
            className="px-6 py-2.5 rounded-xl bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  if (!roomState || !credentials) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="animate-pulse text-amber-300 font-semibold">Loading table...</div>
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

  return (
    <div className="min-h-dvh flex flex-col justify-between bg-[#060d0b]">
      {/* TOP BAR */}
      <header className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#08110e]/95 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-black text-white tracking-wide">{roomState.name}</span>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-400/15 border border-amber-400/40 text-amber-300">
            {roomState.code}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-xs bg-white/5 text-stone-300">
            Round #{roomState.roundNumber}
          </span>
          {roomState.spectator && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 border border-sky-400/40 text-sky-300">
              Spectator
            </span>
          )}
          {roomState.spectatorCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-white/5 text-stone-400">
              👁 {roomState.spectatorCount}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-stone-400">
            {connectionStatus === 'connected' ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
            )}
            {connectionStatus}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {roomState.config.allowSelfTopUp && !roomState.spectator && (
            <button
              onClick={() => setBankOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              Token Bank
            </button>
          )}
          <button
            onClick={() => setActivityOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              activityOpen ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300' : 'bg-white/5 hover:bg-white/10'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-300" />
            Activity
          </button>
          <button
            onClick={() => setLedgerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
          >
            <ScrollText className="w-3.5 h-3.5 text-amber-300" />
            Ledger
          </button>
          <button
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Rules
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              sendAction('LEAVE_ROOM');
              navigate('/');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave
          </button>
        </div>
      </header>

      {/* MAIN TABLE STAGE */}
      <main className="flex-1 p-2.5 sm:p-6 flex flex-col items-center justify-center gap-4 sm:gap-5 max-w-7xl w-full mx-auto">
        <div className="w-full felt-surface border-[6px] sm:border-[10px] border-[#352113] rounded-3xl sm:rounded-[48px] p-3.5 sm:p-8 flex flex-col justify-between gap-4 sm:gap-6 relative">
          {/* CENTER POT & STATUS */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <motion.div
              key={roomState.pot}
              initial={animationsEnabled ? { scale: 0.92 } : false}
              animate={{ scale: 1 }}
              className="px-7 py-3 rounded-2xl bg-black/45 border border-amber-400/45 shadow-xl"
            >
              <div className="text-[10px] uppercase tracking-[0.22em] text-amber-300 font-bold">
                Total Pot
              </div>
              <div className="text-3xl sm:text-4xl font-black text-white">
                {roomState.pot.toLocaleString()}
              </div>
              <div className="text-xs text-stone-300 mt-0.5">
                Blind Stake: <strong className="text-amber-300">{roomState.currentStake.toLocaleString()}</strong> tokens
              </div>
            </motion.div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="px-4 py-1.5 rounded-full bg-black/40 border border-white/10 text-xs sm:text-sm text-stone-200">
                {roomState.lastActionText}
              </span>
              {secondsLeft !== null && roomState.phase === 'PLAYING' && (
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border ${
                    secondsLeft <= 8
                      ? 'bg-rose-950/80 border-rose-400/50 text-rose-300 animate-pulse'
                      : 'bg-black/40 border-amber-400/30 text-amber-300'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {secondsLeft}s
                </span>
              )}
            </div>

            {/* SHOWDOWN WINNER BANNER */}
            <AnimatePresence>
              {roomState.phase === 'SHOWDOWN' && roomState.winners.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-1 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400/20 via-emerald-900/80 to-amber-400/20 border border-amber-400/60 shadow-2xl flex flex-wrap items-center justify-center gap-4"
                >
                  <Trophy className="w-6 h-6 text-amber-300" />
                  <div className="text-left">
                    <div className="text-xs uppercase tracking-widest text-amber-300 font-bold">
                      Winner{roomState.winners.length > 1 ? 's' : ''}
                    </div>
                    <div className="text-sm sm:text-base font-extrabold text-white">
                      {roomState.winners
                        .map((w) => `${w.playerName} (+${w.amount.toLocaleString()} tokens${w.hand ? ` • ${w.hand.label}` : ''})`)
                        .join(' & ')}
                    </div>
                  </div>
                  {(isHost || roomState.phase === 'SHOWDOWN') && (
                    <button
                      onClick={() => sendAction('START_HAND')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Deal Next Hand
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* SEATS GRID */}
          <div className={`grid sm:grid-cols-2 ${roomState.players.length > 6 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
            {roomState.players.map((p, seatIdx) => {
              const isTurn = roomState.phase === 'PLAYING' && p.id === roomState.turnPlayerId;
              const isWinner = winnerIds.has(p.id);
              const isDealer = p.id === roomState.dealerId;

              return (
                <motion.div
                  key={p.id}
                  layout={animationsEnabled}
                  className={`rounded-2xl p-4 border-2 transition-all bg-[#07110e]/85 backdrop-blur-sm ${
                    isWinner
                      ? 'border-emerald-400 shadow-[0_0_25px_rgba(52,211,153,0.3)]'
                      : isTurn
                      ? 'border-amber-400 shadow-[0_0_25px_rgba(245,196,81,0.28)]'
                      : 'border-white/10'
                  } ${p.packed && roomState.phase === 'PLAYING' ? 'opacity-55' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-emerald-950 border border-amber-400/30 flex items-center justify-center text-base shrink-0">
                        {p.avatar}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold text-sm text-white truncate">
                          <span className="truncate">
                            {p.name}
                            {p.id === credentials.playerId ? ' (You)' : ''}
                          </span>
                          {p.id === roomState.hostId && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          {isDealer && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-400 text-stone-950 text-[10px] font-black">
                              D
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400 flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${p.connected ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                          <span>{p.tokens.toLocaleString()} tokens</span>
                          {p.currentBet > 0 && <span className="text-amber-300">• Pot: {p.currentBet}</span>}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        isWinner
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : !p.inHand && roomState.phase !== 'WAITING'
                          ? 'bg-stone-800 text-stone-400'
                          : p.packed
                          ? 'bg-rose-500/20 text-rose-300'
                          : p.seen
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      {isWinner
                        ? 'WINNER'
                        : !p.inHand
                        ? 'SITTING OUT'
                        : p.packed
                        ? 'PACKED'
                        : p.seen
                        ? 'SEEN'
                        : 'BLIND'}
                    </span>
                  </div>

                  {/* 3 Cards */}
                  <div className="flex items-center gap-2 min-h-[84px]">
                    {p.cards && p.cards.length === 3
                      ? p.cards.map((card, i) => (
                          <PlayingCard
                            key={`${card.rank}-${card.suit}-${i}`}
                            card={card}
                            index={i}
                            size="md"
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
                            size="md"
                            dealDelay={seatIdx * 0.08}
                          />
                        ))}
                  </div>

                  {p.handEval && (
                    <div className="mt-2 text-xs font-bold text-amber-300">{p.handEval.label}</div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* HAND RANK VISUALIZER (shown when current player has Seen their cards) */}
        {me?.seen && me.handEval && roomState.phase === 'PLAYING' && !me.packed && (
          <div className="w-full max-w-2xl">
            <HandRankVisualizer evaluation={me.handEval} />
          </div>
        )}

        {/* LIVE GAME ACTIVITY FEED */}
        {activityOpen && (
          <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0b1512] p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Live Game Activity Feed
              </h3>
              <button
                onClick={() => setActivityOpen(false)}
                className="text-xs text-stone-400 hover:text-white cursor-pointer"
              >
                Hide
              </button>
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs text-stone-300">
              {roomState.activityLog.map((a) => (
                <div key={a.id} className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] flex items-center justify-between gap-2">
                  <span>{a.message}</span>
                  <span className="text-[10px] text-stone-500 shrink-0">{a.category}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* BOTTOM ACTION DOCK (only valid actions enabled/shown) */}
      <footer className="sticky bottom-0 z-20 px-3 sm:px-6 py-3 border-t border-white/10 bg-[#08110e]/95 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        {roomState.spectator ? (
          <div className="flex items-center gap-2 text-xs sm:text-sm text-sky-300 font-semibold">
            <Eye className="w-4 h-4" />
            Spectating live table ({roomState.players.length}/{roomState.config.maxPlayers} players)
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Coins className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-stone-400">Your Token Balance</div>
              <div className="text-lg sm:text-xl font-black text-amber-300">{me ? me.tokens.toLocaleString() : '0'}</div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {act?.canSee && (
            <button
              onClick={() => sendAction('SEE_CARDS')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-sm cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              See Cards
            </button>
          )}

          {act?.isTurn && (
            <>
              <button
                onClick={() => sendAction('PACK')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-500/50 text-rose-300 hover:bg-rose-500/10 font-bold text-sm cursor-pointer"
              >
                Pack
              </button>

              <button
                onClick={() => sendAction('BET', { isRaise: false })}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-sm cursor-pointer"
              >
                {betWord} ({callAmt.toLocaleString()})
              </button>

              {raiseAmt !== null && (
                <button
                  onClick={() => sendAction('BET', { isRaise: true })}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-stone-950 font-extrabold text-sm cursor-pointer"
                >
                  Raise 2x ({raiseAmt.toLocaleString()})
                </button>
              )}

              {act.canSideShow && (
                <button
                  onClick={() => sendAction('SIDE_SHOW')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm cursor-pointer"
                >
                  Side Show
                </button>
              )}

              {act.canShow && (
                <button
                  onClick={() => sendAction('CALL_SHOW')}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-sm cursor-pointer"
                >
                  Show ({callAmt.toLocaleString()})
                </button>
              )}
            </>
          )}

          {!roomState.spectator && !act?.isTurn && !act?.canSee && roomState.phase === 'PLAYING' && (
            <span className="text-xs text-stone-400 italic">
              {me?.packed ? 'You packed this round. Watching...' : 'Waiting for current player...'}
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
