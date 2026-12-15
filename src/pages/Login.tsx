import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSavedAlias, joinRoom, signIn, validCode } from '../services/gameService';
import { configured } from '../services/supabase';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Layout } from '../components/Layout';
import { RulesModal } from '../components/game/RulesModal';
import { ShieldAlert, HelpCircle } from 'lucide-react';

export const Login: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [username, setUsername] = useState(() => getSavedAlias());
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showRules, setShowRules] = useState(false);

    const inviteRoom = useMemo(() => {
        const fromHash = new URLSearchParams(location.search).get('room');
        const fromWindow = new URLSearchParams(window.location.search).get('room');
        const code = (fromHash || fromWindow || '').trim().toUpperCase();
        return validCode(code) ? code : '';
    }, [location.search]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        const alias = username.trim();
        if (alias.length < 2) return;

        setLoading(true);
        setError('');
        try {
            await signIn(alias);
            if (inviteRoom) {
                const snap = await joinRoom(inviteRoom, alias);
                window.history.replaceState(null, '', window.location.pathname + `#/room/${snap.room.roomId}`);
                navigate(`/room/${snap.room.roomId}`, { state: { initialSnapshot: snap } });
            } else {
                navigate('/lobby');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Login failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />

            <div className="flex flex-col items-center justify-center min-h-[65vh]">
                <div className="mb-8 text-center relative">
                    <button
                        onClick={() => setShowRules(true)}
                        className="absolute -right-10 top-0 text-slate-400 hover:text-yellow-400 transition-colors"
                        title="How to Play"
                        aria-label="How to Play"
                    >
                        <HelpCircle className="w-6 h-6" />
                    </button>

                    <ShieldAlert className="w-20 h-20 text-red-500 mx-auto mb-4 animate-pulse" />
                    <h1 className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-red-500 to-blue-500 bg-clip-text text-transparent">
                        SECRET THREAT
                    </h1>
                    <p className="text-slate-400 mt-2">Trust no one. Suspect everyone.</p>
                </div>

                <Card className="w-full max-w-md">
                    {inviteRoom && (
                        <div className="mb-4 p-3 rounded-lg bg-blue-950/60 border border-blue-500/40 text-sm text-blue-200 text-center">
                            Joining operation <span className="font-mono font-bold text-blue-300 tracking-wider">{inviteRoom}</span>
                        </div>
                    )}
                    <form onSubmit={handleLogin} className="space-y-5">
                        <div>
                            <label htmlFor="codename" className="block text-sm font-medium text-slate-400 mb-2">
                                Codename
                            </label>
                            <Input
                                id="codename"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter your alias..."
                                minLength={2}
                                maxLength={16}
                                required
                                autoFocus
                            />
                        </div>
                        {error && (
                            <p role="alert" className="text-sm text-red-400 bg-red-950/40 border border-red-800/60 rounded-lg px-3 py-2">
                                {error}
                            </p>
                        )}
                        {!configured && (
                            <p className="text-sm text-amber-300 bg-amber-950/40 border border-amber-700/50 rounded-lg px-3 py-2">
                                Live server is not connected yet.
                            </p>
                        )}
                        <Button
                            type="submit"
                            className="w-full"
                            disabled={!configured || loading || username.trim().length < 2}
                            size="lg"
                        >
                            {loading
                                ? 'Authenticating...'
                                : inviteRoom
                                    ? `Enter Operation ${inviteRoom}`
                                    : 'Enter the Shadows'}
                        </Button>
                    </form>
                </Card>

                <div className="mt-8 text-slate-600 text-sm font-mono flex flex-col items-center gap-2">
                    <div className="flex items-center gap-2">
                        <span>Developed by Donnerzeus</span>
                        <span className="w-1 h-1 rounded-full bg-slate-600"></span>
                        <span className="text-slate-500">v2.0.0</span>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-slate-400 hover:text-slate-200 text-xs"
                        onClick={() => setShowRules(true)}
                    >
                        How to Play / Nasıl Oynanır
                    </Button>
                </div>
            </div>
        </Layout>
    );
};
