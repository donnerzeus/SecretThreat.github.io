import type { GameSnapshot, PolicyType, Room, VoteChoice } from '../types';
import { ensureSession, stPlay } from './supabase';

const ALIAS_KEY = 'st_alias';
const ROOM_KEY = 'st_room';

export const validCode = (code: string): boolean => /^[A-HJ-NP-Z2-9]{4,6}$/.test(code.trim().toUpperCase());

export function getSavedAlias(): string {
    try {
        return localStorage.getItem(ALIAS_KEY) || '';
    } catch {
        return '';
    }
}

export function setSavedAlias(alias: string): void {
    try {
        const clean = alias.trim();
        if (clean) localStorage.setItem(ALIAS_KEY, clean);
        else localStorage.removeItem(ALIAS_KEY);
    } catch {
        // ignore storage errors
    }
}

export function getSavedRoom(): string {
    try {
        return localStorage.getItem(ROOM_KEY) || '';
    } catch {
        return '';
    }
}

export function setSavedRoom(code: string): void {
    try {
        if (code) localStorage.setItem(ROOM_KEY, code);
        else localStorage.removeItem(ROOM_KEY);
    } catch {
        // ignore storage errors
    }
}

export function roleCountsFor(playerCount: number): { guardians: number; shadows: number; secretThreat: number } {
    const n = Math.max(5, Math.min(10, Math.floor(playerCount)));
    const map: Record<number, { guardians: number; shadows: number }> = {
        5: { guardians: 3, shadows: 1 },
        6: { guardians: 4, shadows: 1 },
        7: { guardians: 4, shadows: 2 },
        8: { guardians: 5, shadows: 2 },
        9: { guardians: 5, shadows: 3 },
        10: { guardians: 6, shadows: 3 },
    };
    return { ...map[n], secretThreat: 1 };
}

export function shadowPowerLabel(slot: number, playerCount: number): string | null {
    if (slot === 1 && playerCount >= 9) return 'Investigate';
    if (slot === 2) return 'Investigate';
    if (slot === 3) return playerCount >= 7 ? 'Special Elec.' : 'Peek';
    if (slot === 4) return 'Execution';
    if (slot === 5) return 'Exec + Veto';
    return null;
}

export function canNominate(room: Pick<Room, 'eligibleChancellors'>, uid: string): boolean {
    return room.eligibleChancellors.includes(uid);
}

export async function signIn(username: string): Promise<{ uid: string; displayName: string }> {
    const clean = username.trim();
    if (clean.length < 2 || clean.length > 16) {
        throw new Error('Codename must be 2–16 characters.');
    }
    const uid = await ensureSession();
    setSavedAlias(clean);
    return { uid, displayName: clean };
}

export async function createRoom(displayName: string): Promise<GameSnapshot> {
    await ensureSession();
    const snap = (await stPlay('create', '', displayName.trim())) as GameSnapshot;
    setSavedRoom(snap.room.roomId);
    return snap;
}

export async function joinRoom(roomId: string, displayName: string): Promise<GameSnapshot> {
    await ensureSession();
    const code = roomId.trim().toUpperCase();
    const snap = (await stPlay('join', code, displayName.trim())) as GameSnapshot;
    setSavedRoom(snap.room.roomId);
    return snap;
}

export async function syncRoom(roomId: string): Promise<GameSnapshot> {
    await ensureSession();
    return (await stPlay('sync', roomId.trim().toUpperCase())) as GameSnapshot;
}

export async function leaveRoom(roomId: string, stage: number): Promise<void> {
    await ensureSession();
    await stPlay('leave', roomId, '', stage);
    setSavedRoom('');
}

export async function addBot(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('add_bot', roomId, '', stage)) as GameSnapshot;
}

export async function kickPlayer(roomId: string, targetUid: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('kick', roomId, targetUid, stage)) as GameSnapshot;
}

export async function startGame(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('start', roomId, '', stage)) as GameSnapshot;
}

export async function resetGame(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('reset', roomId, '', stage)) as GameSnapshot;
}

export async function nominateChancellor(roomId: string, candidateUid: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('nominate', roomId, candidateUid, stage)) as GameSnapshot;
}

export async function voteOnGovernment(roomId: string, vote: VoteChoice, stage: number): Promise<GameSnapshot> {
    return (await stPlay('vote', roomId, vote, stage)) as GameSnapshot;
}

export async function forceEndVoting(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('force_end_voting', roomId, '', stage)) as GameSnapshot;
}

export async function processVotingResults(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('proceed_vote', roomId, '', stage)) as GameSnapshot;
}

export async function discardPolicy(roomId: string, policy: PolicyType, stage: number): Promise<GameSnapshot> {
    return (await stPlay('discard', roomId, policy, stage)) as GameSnapshot;
}

export async function requestVeto(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('request_veto', roomId, '', stage)) as GameSnapshot;
}

export async function respondToVeto(roomId: string, approved: boolean, stage: number): Promise<GameSnapshot> {
    return (await stPlay('respond_veto', roomId, approved ? 'approve' : 'reject', stage)) as GameSnapshot;
}

export async function performInvestigate(roomId: string, targetUid: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('investigate', roomId, targetUid, stage)) as GameSnapshot;
}

export async function endInvestigation(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('end_investigate', roomId, '', stage)) as GameSnapshot;
}

export async function performExecution(roomId: string, targetUid: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('execute', roomId, targetUid, stage)) as GameSnapshot;
}

export async function performSpecialElection(roomId: string, targetUid: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('special_election', roomId, targetUid, stage)) as GameSnapshot;
}

export async function endPeek(roomId: string, stage: number): Promise<GameSnapshot> {
    return (await stPlay('end_peek', roomId, '', stage)) as GameSnapshot;
}
