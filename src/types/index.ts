export type Role = 'Guardian' | 'Shadow' | 'SecretThreat';
export type Team = 'Guardians' | 'Shadows';
export type GameStatus = 'lobby' | 'in-progress' | 'ended';
export type VoteChoice = 'yes' | 'no';
export type PolicyType = 'Guardian' | 'Shadow';

export type TurnPhase =
    | 'nominating'
    | 'voting'
    | 'voting_results'
    | 'legislating_president'
    | 'legislating_chancellor'
    | 'veto_requested'
    | 'pp_investigate'
    | 'pp_investigate_result'
    | 'pp_execution'
    | 'pp_special_election'
    | 'pp_peek'
    | 'game_over';

export interface Player {
    uid: string;
    displayName: string;
    isHost: boolean;
    isAlive: boolean;
    isBot: boolean;
    online: boolean;
    investigated: boolean;
    role: Role | null;
    team: Team | null;
}

export interface MeState {
    uid: string;
    displayName: string;
    isHost: boolean;
    isAlive: boolean;
    role: Role | null;
    team: Team | null;
}

export interface GameLog {
    id: string;
    message: string;
    type: 'info' | 'success' | 'danger' | 'warning';
    createdAt: string;
}

export interface InvestigationResult {
    uid: string;
    displayName: string;
    team: Team;
}

export interface Room {
    roomId: string;
    hostUid: string;
    status: GameStatus;
    turnPhase: TurnPhase;
    stage: number;
    minPlayers: number;
    maxPlayers: number;
    playerOrder: string[];
    electionTracker: number;
    guardianPolicies: number;
    shadowPolicies: number;
    currentPresidentUid: string | null;
    currentChancellorCandidateUid: string | null;
    currentChancellorUid: string | null;
    previousPresidentUid: string | null;
    previousChancellorUid: string | null;
    winner: Team | null;
    winReason: string | null;
    lastPolicyEnacted: PolicyType | null;
    vetoPowerUnlocked: boolean;
    deckCount: number;
    discardCount: number;
    eligibleChancellors: string[];
    hand: PolicyType[];
    peekCards: PolicyType[];
    votedUids: string[];
    votes: Record<string, VoteChoice>;
    myVote: VoteChoice | null;
    lastInvestigated: InvestigationResult | null;
    investigations: Record<string, Team>;
    now: string;
}

export interface GameSnapshot {
    room: Room;
    me: MeState;
    players: Player[];
    logs: GameLog[];
    notice?: string;
}

export interface AuthUser {
    uid: string;
    displayName: string;
}
