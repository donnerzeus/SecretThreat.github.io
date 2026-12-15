import { createClient } from '@supabase/supabase-js';
import type { GameSnapshot } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configured = Boolean(supabaseUrl && supabaseKey);
export const supabase = configured ? createClient(supabaseUrl!, supabaseKey!) : null;

let pendingSession: Promise<string> | undefined;

export class GameError extends Error {
    business: boolean;
    constructor(message: string, business = false) {
        super(message);
        this.business = business;
    }
}

export async function ensureSession(): Promise<string> {
    if (!supabase) throw new GameError('Game server is not configured.');
    if (!pendingSession) {
        pendingSession = (async () => {
            const { data, error } = await supabase.auth.getSession();
            if (error) throw error;
            if (data.session?.user?.id) return data.session.user.id;
            const signedIn = await supabase.auth.signInAnonymously();
            if (signedIn.error || !signedIn.data.user?.id) {
                throw signedIn.error ?? new GameError('Anonymous sign-in failed.');
            }
            return signedIn.data.user.id;
        })().finally(() => {
            pendingSession = undefined;
        });
    }
    return pendingSession;
}

export async function stPlay(
    action: string,
    roomCode = '',
    value = '',
    expectedStage: number | null = null,
): Promise<GameSnapshot | Record<string, never>> {
    if (!supabase) throw new GameError('Game server is not configured.');
    const { data, error } = await supabase
        .rpc('st_play', {
            action,
            room_code: roomCode,
            value,
            expected_stage: expectedStage,
        })
        .abortSignal(AbortSignal.timeout(12000));

    if (error) {
        if (error.code === 'P0001') {
            throw new GameError(error.message, true);
        }
        throw new GameError('Could not reach game server. Check your connection and try again.');
    }
    return data as GameSnapshot | Record<string, never>;
}

export function watchRoom(
    code: string,
    onChange: () => void,
    onStatus?: (connected: boolean) => void,
): () => void {
    if (!supabase) return () => {};
    const channel = supabase
        .channel(`secret-threat-${code}`, {
            config: { postgres_changes_options: { wait: true } } as Record<string, unknown>,
        })
        .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'st_signal', filter: `code=eq.${code}` },
            onChange,
        )
        .subscribe((status) => {
            onStatus?.(status === 'SUBSCRIBED');
        });
    return () => {
        void supabase.removeChannel(channel);
    };
}
