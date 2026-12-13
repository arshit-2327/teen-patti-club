import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Lock,
  Coins,
  Eye,
  Bot,
  Trophy,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Crown,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Modal, RulesModal } from '../components/Modals';
import { PlayingCard } from '../components/PlayingCard';
import { useGameStore } from '../store/useGameStore';
import { API_BASE_URL } from '../config';
import type { RoomCredentials } from '../types/game';

const AVATARS = ['♠', '👑', '💎', '🔥', '🦁', '🌙', '⚡', '🎯'];

const FEATURES = [
  { icon: Users, title: 'Real-time Multiplayer', desc: 'Instant WebSocket sync for up to 6 players with live turn timers and reconnect support.' },
  { icon: Lock, title: 'Private Tables', desc: 'Host-only private invite links, room locks, and pre-game player management.' },
  { icon: Coins, title: 'Virtual Token Wallet', desc: 'No physical chips needed. Track buy-ins, bets, wins, and net settlement effortlessly.' },
  { icon: Eye, title: 'Blind & Seen Gameplay', desc: 'Authentic Teen Patti rules: Blind, Chaal, Raise, Side Show, Show, and Pot Limit.' },
  { icon: Bot, title: 'Practice Bots', desc: 'Add smart AI friends to your table anytime to test strategies or fill seats.' },
  { icon: Trophy, title: 'Live Leaderboard', desc: 'Real-time net profit/loss standings and round-by-round winner history.' },
  { icon: ShieldCheck, title: 'Secure Gameplay', desc: 'Server-authoritative SecureRandom shuffling. Hidden cards never leave the server.' },
];

export function LandingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { connectWebSocket, addToast, muted, toggleMute } = useGameStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [hostName, setHostName] = useState('');
  const [hostAvatar, setHostAvatar] = useState('👑');
  const [roomName, setRoomName] = useState('Royal Emerald Table');
  const [startingTokens, setStartingTokens] = useState(1000);
  const [bootAmount, setBootAmount] = useState(10);
  const [maxChaal, setMaxChaal] = useState(1280);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [allowSelfTopUp, setAllowSelfTopUp] = useState(false);
  const [privateRoom, setPrivateRoom] = useState(false);

  // Join form state
  const [joinName, setJoinName] = useState('');
  const [joinAvatar, setJoinAvatar] = useState('♠');
  const [joinCode, setJoinCode] = useState('');
  const [inviteToken, setInviteToken] = useState('');
  const [joinAsSpectator, setJoinAsSpectator] = useState(false);

  useEffect(() => {
    const inv = searchParams.get('invite');
    const room = searchParams.get('room');
    if (inv) {
      setInviteToken(inv);
      setJoinOpen(true);
    } else if (room) {
      setJoinCode(room.toUpperCase().slice(0, 6));
      setJoinOpen(true);
    }
  }, [searchParams]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: hostName.trim(),
          avatar: hostAvatar,
          roomName: roomName.trim(),
          minPlayers: 2,
          maxPlayers,
          startingTokens,
          bootAmount,
          maxChaal,
          potLimit: maxChaal * 8,
          allowSelfTopUp,
          botsEnabled: true,
          privateRoom,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not create table');
      const creds: RoomCredentials = data;
      connectWebSocket(creds);
      navigate(`/lobby/${creds.roomCode}`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to create room', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/rooms/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: joinName.trim(),
          avatar: joinAvatar,
          roomCode: inviteToken ? null : joinCode.trim().toUpperCase(),
          inviteToken: inviteToken || null,
          spectator: joinAsSpectator,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not join table');
      const creds: RoomCredentials = data;
      connectWebSocket(creds);
      navigate(`/lobby/${creds.roomCode}`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to join room', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-hidden">
      {/* Subtle ambient particles */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden casino-backdrop">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-purple-600/15 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[420px] h-[420px] rounded-full bg-amber-400/10 blur-[120px]" />
      </div>

      {/* Top Nav */}
      <header className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 font-black flex items-center justify-center shadow-lg shadow-amber-500/25">
            ♠
          </div>
          <span className="font-display font-black tracking-wider text-base sm:text-lg text-white">
            3 PATTI <span className="text-amber-400">CLUB</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setRulesOpen(true)}
            className="text-sm font-medium text-stone-300 hover:text-amber-300 transition cursor-pointer px-3 py-1.5"
          >
            Rules
          </button>
          <button
            onClick={toggleMute}
            className="p-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-stone-300 cursor-pointer"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setJoinOpen(true)}
            className="hidden sm:inline-flex px-4 py-2 rounded-xl border border-amber-400/40 text-amber-300 hover:bg-amber-400/10 text-sm font-semibold transition cursor-pointer"
          >
            Join Table
          </button>
        </div>
      </header>

      {/* HERO SECTION */}
      <main className="relative z-10 flex-1">
        <section className="max-w-7xl mx-auto px-6 pt-8 pb-20 lg:pt-14 lg:pb-28 grid lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 text-xs font-semibold tracking-wide mb-6">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              FRIENDLY MULTIPLAYER • VIRTUAL TOKENS ONLY
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.1] mb-5">
              Your Table. <br />
              Your Friends. <br />
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300 bg-clip-text text-transparent">
                Your Game.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-stone-300 max-w-xl leading-relaxed mb-8">
              Play authentic Indian Teen Patti online with friends—complete with virtual token wallets,
              real-time Blind &amp; Seen betting, 3D card reveals, and instant net settlement. No physical chips required.
            </p>

            <div className="flex flex-wrap gap-4">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-extrabold text-base shadow-xl shadow-amber-500/25 cursor-pointer"
              >
                <Crown className="w-5 h-5" />
                Create Private Table
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setJoinOpen(true)}
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl border border-emerald-400/35 bg-emerald-950/60 hover:bg-emerald-900/60 text-white font-bold text-base backdrop-blur-md cursor-pointer"
              >
                Join Table
                <ArrowRight className="w-4 h-4 text-amber-400" />
              </motion.button>
            </div>
          </motion.div>

          {/* Animated Three-Card Hero Illustration */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="relative flex items-center justify-center py-10"
          >
            <div className="relative w-full max-w-md aspect-[4/3] rounded-[999px] casino-rail p-3.5 flex items-center justify-center">
              <div className="w-full h-full rounded-[999px] felt-surface flex flex-col items-center justify-center p-6">
                <div className="font-display text-[11px] uppercase tracking-[0.25em] text-amber-300/90 font-bold mb-3">
                  PURE SEQUENCE • A♠ K♠ Q♠
                </div>

              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="flex items-center justify-center gap-3 my-2"
              >
                <PlayingCard card={{ rank: 14, suit: 'S' }} index={0} size="lg" highlighted />
                <PlayingCard card={{ rank: 13, suit: 'S' }} index={1} size="lg" highlighted />
                <PlayingCard card={{ rank: 12, suit: 'S' }} index={2} size="lg" highlighted />
              </motion.div>

              <div className="mt-5 px-4 py-1.5 rounded-full bg-black/45 border border-amber-400/30 text-amber-300 text-xs font-bold">
                1,000 Virtual Tokens • Ready to Deal
              </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* FEATURES SECTION */}
        <section className="max-w-7xl mx-auto px-6 py-16 border-t border-white/10">
          <div className="text-center mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-black text-white mb-3">Built for Friendly Card Nights</h2>
            <p className="text-stone-400 max-w-2xl mx-auto">
              Every detail—from server-authoritative card shuffling to host-controlled private tables—is crafted for fair, effortless play.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="rounded-2xl border border-amber-400/15 bg-[#150b24]/85 backdrop-blur-sm p-5 hover:border-amber-400/45 transition"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center mb-4">
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-white mb-1.5">{f.title}</h3>
                <p className="text-sm text-stone-400 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="max-w-5xl mx-auto px-6 py-16">
          <h2 className="text-3xl font-black text-center text-white mb-10">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: '01', title: 'Create or Join a Table', desc: 'Set your starting tokens, boot amount, and privacy mode—or enter a friend’s room code.' },
              { step: '02', title: 'Invite Friends', desc: 'As the host, share your private invite link or add practice bots to fill the table.' },
              { step: '03', title: 'Play Teen Patti & Enjoy', desc: 'Bet Blind or Seen, trigger Side Shows, reveal hands in 3D, and settle tokens cleanly.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <div className="text-2xl font-black text-amber-400 mb-2">{item.step}</div>
                <h3 className="font-bold text-white text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-stone-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-white/10 bg-[#060b09]/90 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <div className="flex flex-wrap items-center gap-5">
            <span className="font-bold text-stone-200">3 Patti Club</span>
            <button onClick={() => setRulesOpen(true)} className="hover:text-amber-300 cursor-pointer">Rules</button>
            <span>Fair Play: Server-Authoritative SecureRandom</span>
            <span>Privacy: In-Memory Session Only</span>
            <span>Contact: Host Table Support</span>
          </div>
          <p className="text-center md:text-right text-stone-500">
            Virtual tokens are strictly for friendly entertainment. No real-money gambling or cash-out. Restarting the server clears active rooms.
          </p>
        </div>
      </footer>

      {/* CREATE TABLE MODAL */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Private Table" icon={<Crown className="w-5 h-5" />}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-xs text-stone-300">
              <span className="block mb-1 font-semibold">Your Name</span>
              <input
                type="text"
                required
                maxLength={20}
                placeholder="e.g. Aarav"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="block text-xs text-stone-300">
              <span className="block mb-1 font-semibold">Table Name</span>
              <input
                type="text"
                required
                maxLength={32}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2.5 text-sm text-white"
              />
            </label>
          </div>

          <div>
            <span className="block text-xs font-semibold text-stone-300 mb-1.5">Choose Avatar</span>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((av) => (
                <button
                  type="button"
                  key={av}
                  onClick={() => setHostAvatar(av)}
                  className={`w-9 h-9 rounded-xl border text-base cursor-pointer ${
                    hostAvatar === av ? 'border-amber-400 bg-amber-400/20' : 'border-white/10 bg-stone-950'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block text-xs text-stone-300">
              <span className="block mb-1">Starting Tokens</span>
              <input
                type="number"
                min={100}
                max={1000000}
                step={100}
                value={startingTokens}
                onChange={(e) => setStartingTokens(Number(e.target.value))}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-2.5 py-2 text-sm text-white"
              />
            </label>
            <label className="block text-xs text-stone-300">
              <span className="block mb-1">Boot</span>
              <input
                type="number"
                min={5}
                max={10000}
                step={5}
                value={bootAmount}
                onChange={(e) => setBootAmount(Number(e.target.value))}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-2.5 py-2 text-sm text-white"
              />
            </label>
            <label className="block text-xs text-stone-300">
              <span className="block mb-1">Max Chaal</span>
              <input
                type="number"
                min={40}
                max={500000}
                step={20}
                value={maxChaal}
                onChange={(e) => setMaxChaal(Number(e.target.value))}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-2.5 py-2 text-sm text-white"
              />
            </label>
            <label className="block text-xs text-stone-300">
              <span className="block mb-1">Max Players</span>
              <select
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-2.5 py-2 text-sm text-white"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={allowSelfTopUp}
              onChange={(e) => setAllowSelfTopUp(e.target.checked)}
              className="rounded accent-amber-400"
            />
            <span>Allow Extra Token Top-Up &amp; Grants</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={privateRoom}
              onChange={(e) => setPrivateRoom(e.target.checked)}
              className="rounded accent-amber-400"
            />
            <span>Private Invite-Only Mode (require host's invitation link to join)</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-sm cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Creating Table...' : 'Create Table & Enter Lobby'}
          </button>
        </form>
      </Modal>

      {/* JOIN TABLE MODAL */}
      <Modal open={joinOpen} onClose={() => setJoinOpen(false)} title="Join a Friend's Table" icon={<Users className="w-5 h-5" />}>
        <form onSubmit={handleJoin} className="space-y-4">
          <label className="block text-xs text-stone-300">
            <span className="block mb-1 font-semibold">Your Name</span>
            <input
              type="text"
              required
              maxLength={20}
              placeholder="e.g. Diya"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2.5 text-sm text-white"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold text-stone-300 mb-1.5">Choose Avatar</span>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((av) => (
                <button
                  type="button"
                  key={av}
                  onClick={() => setJoinAvatar(av)}
                  className={`w-9 h-9 rounded-xl border text-base cursor-pointer ${
                    joinAvatar === av ? 'border-amber-400 bg-amber-400/20' : 'border-white/10 bg-stone-950'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          {inviteToken ? (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
              <span>Joining via Private Invitation Link</span>
              <button
                type="button"
                onClick={() => setInviteToken('')}
                className="text-amber-300 underline cursor-pointer"
              >
                Use Room Code Instead
              </button>
            </div>
          ) : (
            <label className="block text-xs text-stone-300">
              <span className="block mb-1 font-semibold">6-Character Room Code</span>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="e.g. A7K9P2"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2.5 text-sm text-white tracking-widest font-mono uppercase"
              />
            </label>
          )}

          <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={joinAsSpectator}
              onChange={(e) => setJoinAsSpectator(e.target.checked)}
              className="rounded accent-emerald-400"
            />
            <span>Join as Spectator (Watch live without taking a seat)</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-sm cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Joining...' : joinAsSpectator ? 'Watch Table' : 'Join Table'}
          </button>
        </form>
      </Modal>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
