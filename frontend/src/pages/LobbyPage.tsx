import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Crown,
  Copy,
  Check,
  UserMinus,
  Bot,
  Play,
  Settings,
  LogOut,
  ShieldAlert,
  Coins,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ConfirmRemoveModal, RulesModal, SettingsModal, TokenBankModal } from '../components/Modals';
import type { PlayerView } from '../types/game';

export function LobbyPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const {
    credentials,
    roomState,
    connectionStatus,
    kickedReason,
    clearKicked,
    sendAction,
    updateConfig,
    addToast,
  } = useGameStore();

  const [copied, setCopied] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<PlayerView | null>(null);
  const [bankOpen, setBankOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!credentials && !kickedReason) {
      navigate(code ? `/?room=${code}` : '/');
    }
  }, [credentials, kickedReason, code, navigate]);

  useEffect(() => {
    if (roomState?.phase === 'PLAYING' && code) {
      navigate(`/table/${code}`);
    }
  }, [roomState?.phase, code, navigate]);

  if (kickedReason) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-[#120b0d] p-7 text-center shadow-2xl">
          <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white mb-2">Removed from Table</h1>
          <p className="text-sm text-stone-300 mb-6">{kickedReason}</p>
          <button
            onClick={() => {
              clearKicked();
              navigate('/');
            }}
            className="px-6 py-2.5 rounded-xl bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  if (!roomState || !credentials) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="animate-pulse text-amber-300 font-semibold">Connecting to lobby...</div>
      </div>
    );
  }

  const isHost = roomState.hostId === credentials.playerId;
  const me = roomState.players.find((p) => p.id === credentials.playerId);
  const inviteUrl =
    isHost && roomState.inviteToken
      ? `${window.location.origin}/?invite=${roomState.inviteToken}`
      : null;

  const emptySeats = Math.max(0, roomState.config.maxPlayers - roomState.players.length);

  async function copyInvite() {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    addToast('Private invitation link copied!', 'success');
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-dvh casino-backdrop flex flex-col max-w-6xl mx-auto px-4 sm:px-6 py-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-amber-400/20">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-black text-amber-300 tracking-wide">{roomState.name}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-400/15 border border-amber-400/40 text-amber-300">
              {roomState.code}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              {connectionStatus === 'connected' ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5 text-rose-400" />}
              {connectionStatus}
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-1">
            Pre-Game Lobby • {roomState.players.length}/{roomState.config.maxPlayers} Players • Boot {roomState.config.bootAmount} tokens
            {roomState.spectatorCount > 0 && ` • ${roomState.spectatorCount} Spectator${roomState.spectatorCount > 1 ? 's' : ''}`}
            {roomState.spectator && ' • Watching as Spectator'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {roomState.config.allowSelfTopUp && (
            <button
              onClick={() => setBankOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-bold cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              Token Bank
            </button>
          )}
          <button
            onClick={() => setRulesOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
          >
            Rules
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 cursor-pointer"
            aria-label="Audio and visual settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              sendAction('LEAVE_ROOM');
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave
          </button>
        </div>
      </header>

      <div className="grid lg:grid-cols-3 gap-6 mt-6 flex-1">
        {/* Players List */}
        <section className="lg:col-span-2 space-y-4">
          {/* HOST-ONLY INVITE BOX (strictly hidden for non-hosts) */}
          {isHost && inviteUrl && (
            <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-400/10 to-emerald-950/60 p-4">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Crown className="w-4 h-4" /> Host-Only Private Invitation Link
                </span>
                <span className="text-[11px] text-stone-400">Only you can view &amp; share this link</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  readOnly
                  value={inviteUrl}
                  className="flex-1 min-w-[200px] rounded-xl bg-stone-950/90 border border-white/15 px-3 py-2 text-xs font-mono text-stone-200"
                />
                <button
                  onClick={copyInvite}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-amber-400/20 bg-[#150b24]/85 backdrop-blur-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-white">Seated Players ({roomState.players.length}/{roomState.config.maxPlayers})</h2>
              {isHost && roomState.config.botsEnabled && roomState.players.length < roomState.config.maxPlayers && (
                <button
                  onClick={() => sendAction('ADD_BOT')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-amber-300" />
                  + Add Practice Bot
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {roomState.players.map((p) => {
                const pIsHost = p.id === roomState.hostId;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-white/10 bg-white/[0.03]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-amber-400/30 flex items-center justify-center text-lg">
                        {p.avatar}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 font-bold text-sm text-white">
                          <span>{p.name}</span>
                          {p.id === credentials.playerId && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-white/10 text-stone-300">You</span>
                          )}
                          {pIsHost && (
                            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-amber-400/20 text-amber-300">
                              <Crown className="w-3 h-3" /> HOST
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-400">
                          {p.tokens.toLocaleString()} tokens • {p.connected ? 'Online' : 'Disconnected'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          p.ready ? 'bg-emerald-500/20 text-emerald-300' : 'bg-stone-800 text-stone-400'
                        }`}
                      >
                        {p.ready ? 'Ready' : 'Waiting'}
                      </span>

                      {isHost && !pIsHost && !roomState.lobbyLocked && (
                        <button
                          onClick={() => setRemoveTarget(p)}
                          className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                          title={`Remove ${p.name}`}
                          aria-label={`Remove ${p.name}`}
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {Array.from({ length: emptySeats }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="px-4 py-3 rounded-xl border border-dashed border-white/10 text-xs text-stone-500 flex items-center justify-between"
                >
                  <span>Empty Seat</span>
                  <span>Waiting for friend...</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Room Settings & Actions */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-amber-400/20 bg-[#150b24]/85 backdrop-blur-sm p-5 space-y-4">
            <h2 className="font-bold text-white">Table Settings</h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-stone-300">
                <span>Min / Max Players</span>
                <strong className="text-white">{roomState.config.minPlayers} / {roomState.config.maxPlayers}</strong>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Starting Tokens</span>
                <strong className="text-amber-300">{roomState.config.startingTokens.toLocaleString()}</strong>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Boot Amount</span>
                <strong className="text-white">{roomState.config.bootAmount}</strong>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Max Chaal</span>
                <strong className="text-white">{roomState.config.maxChaal}</strong>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Access Mode</span>
                <strong className="text-white">{roomState.config.privateRoom ? 'Private Invite Only' : 'Room Code + Invite'}</strong>
              </div>

              {isHost && !roomState.lobbyLocked && (
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-stone-300">Private Invite Only</span>
                    <input
                      type="checkbox"
                      checked={roomState.config.privateRoom}
                      onChange={(e) => updateConfig({ ...roomState.config, privateRoom: e.target.checked })}
                      className="accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-stone-300">Practice Bots Allowed</span>
                    <input
                      type="checkbox"
                      checked={roomState.config.botsEnabled}
                      onChange={(e) => updateConfig({ ...roomState.config, botsEnabled: e.target.checked })}
                      className="accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-stone-300">Allow Extra Token Top-Up &amp; Grants</span>
                    <input
                      type="checkbox"
                      checked={roomState.config.allowSelfTopUp}
                      onChange={(e) => updateConfig({ ...roomState.config, allowSelfTopUp: e.target.checked })}
                      className="accent-amber-400"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="pt-2 space-y-2.5">
              {roomState.spectator ? (
                <div className="w-full py-3 px-4 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-200 text-xs font-semibold text-center">
                  Spectator Mode — Waiting for host to deal...
                </div>
              ) : !isHost && (
                <button
                  onClick={() => sendAction('TOGGLE_READY')}
                  className={`w-full py-3 rounded-xl font-bold text-sm cursor-pointer ${
                    me?.ready
                      ? 'bg-stone-800 text-stone-200'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                  }`}
                >
                  {me?.ready ? 'Cancel Ready' : 'Mark as Ready'}
                </button>
              )}

              {isHost && (
                <button
                  onClick={() => sendAction('START_HAND')}
                  disabled={!roomState.myActions?.canStartHand}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Deal First Hand
                </button>
              )}
            </div>
          </div>

          {/* Activity Feed */}
          <div className="rounded-2xl border border-amber-400/20 bg-[#150b24]/85 backdrop-blur-sm p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2.5">
              Room Activity
            </h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs text-stone-300">
              {roomState.activityLog.map((a) => (
                <div key={a.id} className="px-2.5 py-1.5 rounded-lg bg-white/[0.03]">
                  {a.message}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <ConfirmRemoveModal
        player={removeTarget}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (removeTarget) {
            sendAction('REMOVE_PLAYER', { targetPlayerId: removeTarget.id });
            setRemoveTarget(null);
          }
        }}
      />
      <TokenBankModal open={bankOpen} onClose={() => setBankOpen(false)} state={roomState} myId={credentials.playerId} />
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
