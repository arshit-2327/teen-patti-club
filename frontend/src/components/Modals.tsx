import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Coins, ScrollText, BookOpen, ShieldAlert, Volume2, VolumeX, Sparkles, Trophy } from 'lucide-react';
import type { PlayerView, RoomStateView } from '../types/game';
import { useGameStore } from '../store/useGameStore';

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  preventClose?: boolean;
}

export function Modal({ open, onClose, title, icon, children, preventClose = false }: ModalProps) {
  useEffect(() => {
    if (!open || preventClose || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, preventClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !preventClose && onClose?.()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88dvh] flex flex-col rounded-2xl border border-amber-400/35 bg-[#150b24] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-400/15 bg-[#10071c]">
              <div className="flex items-center gap-2.5 text-amber-300 font-display font-bold text-base sm:text-lg">
                {icon}
                <h2>{title}</h2>
              </div>
              {!preventClose && onClose && (
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
            <div className="p-5 overflow-y-auto">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TokenBankModal({
  open,
  onClose,
  state,
  myId,
}: {
  open: boolean;
  onClose: () => void;
  state: RoomStateView;
  myId: string;
}) {
  const sendAction = useGameStore((s) => s.sendAction);
  const isHost = state.hostId === myId;
  const [targetId, setTargetId] = useState(state.players[0]?.id ?? myId);
  const [grantAmount, setGrantAmount] = useState(1000);

  useEffect(() => {
    if (open && state.players.length > 0 && !state.players.some((p) => p.id === targetId)) {
      setTargetId(state.players[0].id);
    }
  }, [open, state.players, targetId]);

  return (
    <Modal open={open} onClose={onClose} title="Virtual Token Bank" icon={<Coins className="w-5 h-5" />}>
      <p className="text-sm text-stone-300 mb-4">
        Add virtual tokens for friendly play. All top-ups and host grants are validated on the server and logged in the ledger.
      </p>

      {!state.config.allowSelfTopUp ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          Extra token top-ups and host grants are disabled for this table.
        </div>
      ) : (
        <>
          <div className="mb-6">
            <h3 className="text-xs uppercase tracking-wider text-stone-400 font-semibold mb-2.5">
              Quick Self Top-Up
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              {[500, 1000, 2500].map((amt) => (
                <button
                  key={amt}
                  onClick={() => {
                    sendAction('TOP_UP', { amount: amt });
                    onClose();
                  }}
                  className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm transition cursor-pointer"
                >
                  +{amt.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {isHost && (
            <div className="pt-4 border-t border-white/10">
              <h3 className="text-xs uppercase tracking-wider text-stone-400 font-semibold mb-2.5">
                Host: Grant Tokens to Any Player
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendAction('TOP_UP', { targetPlayerId: targetId, amount: grantAmount });
                  onClose();
                }}
                className="flex flex-wrap gap-2.5"
              >
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="flex-1 min-w-[160px] rounded-xl bg-stone-950 border border-white/15 px-3 py-2 text-sm text-white"
                >
                  {state.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.tokens.toLocaleString()} tokens)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={50}
                  max={100000}
                  step={50}
                  value={grantAmount}
                  onChange={(e) => setGrantAmount(Number(e.target.value))}
                  className="w-28 rounded-xl bg-stone-950 border border-white/15 px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-sm transition cursor-pointer"
                >
                  Grant
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export function LedgerModal({
  open,
  onClose,
  state,
}: {
  open: boolean;
  onClose: () => void;
  state: RoomStateView;
}) {
  const [tab, setTab] = useState<'settlement' | 'ledger' | 'history'>('settlement');

  return (
    <Modal open={open} onClose={onClose} title="Ledger & Friendly Settlement" icon={<ScrollText className="w-5 h-5" />}>
      <div className="flex gap-2 mb-4 border-b border-white/10 pb-3">
        {[
          { id: 'settlement', label: 'Net Settlement' },
          { id: 'ledger', label: 'Token Ledger' },
          { id: 'history', label: 'Round History' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${tab === t.id
                ? 'bg-amber-400 text-stone-950'
                : 'bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'settlement' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-stone-400 border-b border-white/10">
                <th className="py-2 pr-3">Player</th>
                <th className="py-2 px-2 text-center">Games</th>
                <th className="py-2 px-2 text-center">Wins</th>
                <th className="py-2 px-3">Buy-In</th>
                <th className="py-2 px-3">Current</th>
                <th className="py-2 pl-3 text-right">Net P/L</th>
              </tr>
            </thead>
            <tbody>
              {state.players.map((p) => (
                <tr key={p.id} className="border-b border-white/5">
                  <td className="py-2.5 pr-3 font-medium">
                    {p.avatar} {p.name}
                  </td>
                  <td className="py-2.5 px-2 text-center text-stone-300">{p.gamesPlayed}</td>
                  <td className="py-2.5 px-2 text-center text-emerald-300 font-semibold">{p.wins}</td>
                  <td className="py-2.5 px-3 text-stone-400">{p.totalBuyIn.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-amber-300 font-semibold">{p.tokens.toLocaleString()}</td>
                  <td
                    className={`py-2.5 pl-3 text-right font-bold ${p.netTokens > 0 ? 'text-emerald-400' : p.netTokens < 0 ? 'text-rose-400' : 'text-stone-400'
                      }`}
                  >
                    {p.netTokens > 0 ? `+${p.netTokens.toLocaleString()}` : p.netTokens.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {state.ledger.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/5 text-xs"
            >
              <div>
                <span className="font-semibold text-white">{entry.playerName}</span>{' '}
                <span className="text-stone-400">— {entry.note}</span>
              </div>
              <span className={`font-bold shrink-0 ${entry.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {state.roundHistory.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-6">No completed rounds yet.</p>
          ) : (
            state.roundHistory.map((r) => (
              <div
                key={r.roundNumber}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-semibold text-white">
                      Round #{r.roundNumber} — {r.winnerNames.join(' & ')}
                    </div>
                    <div className="text-stone-400">{r.winningHand}</div>
                  </div>
                </div>
                <span className="font-bold text-amber-300">{r.totalPot.toLocaleString()} pot</span>
              </div>
            ))
          )}
        </div>
      )}
    </Modal>
  );
}

export function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Teen Patti Rules & Hand Rankings" icon={<BookOpen className="w-5 h-5" />}>
      <div className="space-y-4 text-sm text-stone-300">
        <div>
          <h3 className="text-amber-300 font-bold mb-2">Hand Rankings (Highest to Lowest)</h3>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li><strong className="text-white">Trail / Trio:</strong> Three cards of the same rank (<code>A-A-A</code> highest).</li>
            <li><strong className="text-white">Pure Sequence:</strong> Three consecutive cards of the same suit (<code>A-K-Q</code> &gt; <code>A-2-3</code> &gt; <code>K-Q-J</code>).</li>
            <li><strong className="text-white">Sequence:</strong> Three consecutive cards of mixed suits.</li>
            <li><strong className="text-white">Color (Flush):</strong> Three cards of the same suit.</li>
            <li><strong className="text-white">Pair:</strong> Two cards of the same rank + kicker.</li>
            <li><strong className="text-white">High Card:</strong> Highest single card wins.</li>
          </ol>
        </div>
        <div className="pt-3 border-t border-white/10">
          <h3 className="text-amber-300 font-bold mb-2">Betting Rules</h3>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong className="text-white">Blind:</strong> Bet without seeing your cards (1x current stake, or 2x to raise).</li>
            <li><strong className="text-white">Seen (Chaal):</strong> After clicking <em>See Cards</em>, bet 2x current stake (or 4x to raise).</li>
            <li><strong className="text-white">Side Show:</strong> When 3+ players are active and both you &amp; the previous player are Seen, compare privately (mandatory — no decline option); lower hand packs.</li>
            <li><strong className="text-white">Show:</strong> When 2 active players remain, pay the current bet to reveal both hands.</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}

export function SideShowModal({
  open,
  requesterName,
  onRespond,
}: {
  open: boolean;
  requesterName: string;
  onRespond: (accept: boolean) => void;
}) {
  return (
    <Modal open={open} preventClose title="Side Show Request" icon={<ShieldAlert className="w-5 h-5" />}>
      <p className="text-sm text-stone-200 mb-5">
        <strong className="text-amber-300">{requesterName}</strong> is requesting a private Side Show with you. If you accept, the lower hand automatically packs.
      </p>
      <div className="flex justify-end gap-3">
        <button
          onClick={() => onRespond(false)}
          className="px-4 py-2 rounded-xl border border-rose-400/50 text-rose-300 hover:bg-rose-500/10 font-semibold text-sm cursor-pointer"
        >
          Decline
        </button>
        <button
          onClick={() => onRespond(true)}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-sm cursor-pointer"
        >
          Accept &amp; Compare
        </button>
      </div>
    </Modal>
  );
}

export function ConfirmRemoveModal({
  player,
  onCancel,
  onConfirm,
}: {
  player: PlayerView | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={Boolean(player)} onClose={onCancel} title="Remove Player" icon={<ShieldAlert className="w-5 h-5 text-rose-400" />}>
      <p className="text-sm text-stone-300 mb-5">
        Are you sure you want to remove <strong className="text-white">{player?.name}</strong> from the lobby? Their seat will be released and they will not be able to rejoin with their current session.
      </p>
      <div className="flex justify-end gap-3">
        <button
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold cursor-pointer"
        >
          Remove Player
        </button>
      </div>
    </Modal>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { muted, animationsEnabled, toggleMute, toggleAnimations } = useGameStore();

  return (
    <Modal open={open} onClose={onClose} title="Audio & Visual Settings">
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/5">
          <div className="flex items-center gap-3">
            {muted ? <VolumeX className="w-5 h-5 text-stone-400" /> : <Volume2 className="w-5 h-5 text-amber-400" />}
            <div>
              <div className="font-semibold text-sm">Sound Effects</div>
              <div className="text-xs text-stone-400">Card deal, flip, chip bets &amp; winner chimes</div>
            </div>
          </div>
          <button
            onClick={toggleMute}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${!muted ? 'bg-emerald-500 text-stone-950' : 'bg-stone-700 text-stone-200'
              }`}
          >
            {muted ? 'Muted' : 'Enabled'}
          </button>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/5">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <div>
              <div className="font-semibold text-sm">Card &amp; Table Animations</div>
              <div className="text-xs text-stone-400">3D card flips, deal motion &amp; winner celebration</div>
            </div>
          </div>
          <button
            onClick={toggleAnimations}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${animationsEnabled ? 'bg-emerald-500 text-stone-950' : 'bg-stone-700 text-stone-200'
              }`}
          >
            {animationsEnabled ? 'Enabled' : 'Reduced'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
