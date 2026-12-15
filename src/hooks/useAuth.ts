import { useState, useEffect } from 'react';
import { supabase, ensureSession } from '../services/supabase';
import { getSavedAlias } from '../services/gameService';
import type { AuthUser } from '../types';

export function useAuth() {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        const alias = getSavedAlias();

        const client = supabase;
        if (!client) {
            setLoading(false);
            return;
        }

        const hydrate = async () => {
            try {
                const { data } = await client.auth.getSession();
                const uid = data.session?.user?.id;
                if (active && uid && alias) {
                    setUser({ uid, displayName: alias });
                } else if (active && alias) {
                    const freshUid = await ensureSession();
                    if (active) setUser({ uid: freshUid, displayName: alias });
                }
            } catch {
                // user will sign in on Login screen
            } finally {
                if (active) setLoading(false);
            }
        };

        void hydrate();

        const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
            if (!active) return;
            const currentAlias = getSavedAlias();
            if (session?.user?.id && currentAlias) {
                setUser({ uid: session.user.id, displayName: currentAlias });
            } else if (!session) {
                setUser(null);
            }
        });

        return () => {
            active = false;
            listener.subscription.unsubscribe();
        };
    }, []);

    return { user, loading };
}
