export type Suit = 'S' | 'H' | 'D' | 'C';

export interface Card {
  rank: number;
  suit: Suit;
}

export interface HandEvaluation {
  category: number;
  categoryName: string;
  tiebreakers: number[];
  label: string;
  explanation: string;
  orderedCards: Card[];
}

export interface RoomConfig {
  minPlayers: number;
  maxPlayers: number;
  startingTokens: number;
  bootAmount: number;
  maxChaal: number;
  potLimit: number;
  allowSelfTopUp: boolean;
  selfTopUpLimit: number;
  botsEnabled: boolean;
  privateRoom: boolean;
  turnTimeoutSeconds: number;
}

export type GamePhase = 'WAITING' | 'PLAYING' | 'SHOWDOWN';

export interface PlayerView {
  id: string;
  name: string;
  avatar: string;
  tokens: number;
  totalBuyIn: number;
  netTokens: number;
  bot: boolean;
  connected: boolean;
  ready: boolean;
  inHand: boolean;
  seen: boolean;
  packed: boolean;
  currentBet: number;
  gamesPlayed: number;
  wins: number;
  cards: Card[] | null;
  handEval: HandEvaluation | null;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  type: 'BUYIN' | 'GRANT' | 'BOOT' | 'BET' | 'WIN';
  playerId: string | null;
  playerName: string;
  amount: number;
  note: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  category: string;
  message: string;
}

export interface RoundSummary {
  roundNumber: number;
  completedAt: string;
  totalPot: number;
  winnerNames: string[];
  winningHand: string;
}

export interface SideShowRequest {
  requesterId: string;
  requesterName: string;
  targetId: string;
  targetName: string;
}

export interface WinnerInfo {
  playerId: string;
  playerName: string;
  amount: number;
  hand: HandEvaluation | null;
}

export interface MyActionsView {
  isHost: boolean;
  isTurn: boolean;
  canSee: boolean;
  betCosts: { callAmount: number; raiseAmount: number | null } | null;
  canSideShow: boolean;
  canShow: boolean;
  mustRespondSideShow: boolean;
  canStartHand: boolean;
}

export interface RoomStateView {
  code: string;
  name: string;
  hostId: string;
  inviteToken: string | null; // Strictly null for non-hosts
  config: RoomConfig;
  phase: GamePhase;
  lobbyLocked: boolean;
  roundNumber: number;
  pot: number;
  currentStake: number;
  dealerId: string | null;
  turnPlayerId: string | null;
  turnDeadline: string | null;
  pendingSideShow: SideShowRequest | null;
  lastActionText: string;
  winners: WinnerInfo[];
  players: PlayerView[];
  ledger: LedgerEntry[];
  activityLog: ActivityLogEntry[];
  roundHistory: RoundSummary[];
  myActions: MyActionsView | null;
  spectatorCount: number;
  spectator: boolean;
}

export interface RoomCredentials {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  host: boolean;
  inviteToken: string | null;
  spectator?: boolean;
}
