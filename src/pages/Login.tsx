import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    createRoom,
    getSavedAlias,
    getSavedRoom,
    joinRoom,
    signIn,
    validCode,
} from '../services/gameService';
import { configured } from '../services/supabase';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Layout } from '../components/Layout';
import { RulesModal } from '../components/game/RulesModal';
import { ShieldAlert, HelpCircle, ArrowRight, RotateCcw } from 'lucide-react';

export const Login: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const inviteRoom = useMemo(() => {
        const fromHash = new URLSearchParams(location.search).get('room');
        const fromWindow = new URLSearchParams(window.location.search).get('room');
        const code = (fromHash || fromWindow || '').trim().toUpperCase();
        return validCode(code) ? code : '';
    }, [location.search]);

    const initialNotice = (location.state as { notice?: string } | null)?.notice || '';
    const [mode, setMode] = useState<'create' | 'join'>(() => (inviteRoom ? 'join' : 'create'));
    const [username, setUsername] = useState(() => getSavedAlias());
    const [roomCode, setRoomCode] = useState(() => inviteRoom);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(initialNotice);
    const [showRules, setShowRules] = useState(false);
    const savedRoom = getSavedRoom();

    const enterOperation = async (targetMode: 'create' | 'join', codeOverride?: string) => {
        const alias = username.trim();
        if (alias.length < 2) {
            setError('Codename must be 2–16 characters.');
            return;
        }
        const targetCode = (codeOverride ?? roomCode).trim().toUpperCase();
        if (targetMode === 'join' && !validCode(targetCode)) {
            setError('Enter a valid 4–6 character operation code.');
            return;
        }

        setLoading(true);
        setError('');
        try {
            await signIn(alias);
            const snap = targetMode === 'create'
                ? await createRoom(alias)
                : await joinRoom(targetCode, alias);
            window.history.replaceState(null, '', `${window.location.pathname}#/room/${snap.room.roomId}`);
            navigate(`/room/${snap.room.roomId}`, { state: { initialSnapshot: snap } });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not connect. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await enterOperation(mode);
    };

    return (
        <Layout maxWidth="narrow">
            <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />

            <div className="space-y-4" data-enter>
                {/* Top Minimal Brand Header */}
                <header className="flex items-center justify-between gap-2 pb-1">
                    <div className="inline-flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-[#2a2d31] border border-[#4e535c] grid place-items-center text-[#ff4a1f]">
                            <ShieldAlert className="w-4 h-4" />
                        </span>
                        <span className="font-display font-bold text-base tracking-tight text-[#eff0f1]">
                            SECRET THREAT
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowRules(true)}
                        aria-label="How to Play"
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#222427] border border-[#373a40] text-xs font-semibold text-[#c5c8ce] hover:text-white hover:border-[#5b6069] transition-colors"
                    >
                        <HelpCircle className="w-4 h-4 text-[#ff4a1f]" />
                        <span>Rules</span>
                    </button>
                </header>

                {/* Hero Cover Art */}
                <section className="st-hero-cover" aria-labelledby="hero-heading">
                    <img
                        src={`${import.meta.env.BASE_URL}images/hq-cover.webp`}
                        alt=""
                        width={1408}
                        height={768}
                        fetchPriority="high"
                    />
                    <div className="p-5 sm:p-6 text-center space-y-2">
                        <p className="font-mono-code text-[11px] uppercase tracking-[0.2em] text-[#ff8666]">
                            5–10 Agents · Covert Deduction
                        </p>
                        <h1
                            id="hero-heading"
                            className="font-display font-bold text-4xl sm:text-5xl leading-[0.95] text-[#eff0f1]"
                        >
                            SECRET <span className="text-[#ff4a1f]">THREAT</span>
                        </h1>
                        <p className="text-sm text-[#c2c5cc]">
                            Elect a government. Enact policies. Expose the traitor.
                        </p>
                    </div>
                </section>

                {/* Unified Mission Gate */}
                <section className="st-card p-4 sm:p-5 -mt-2 relative z-10 shadow-[0_14px_34px_rgba(0,0,0,0.45)]" aria-label="Mission entry">
                    {inviteRoom && (
                        <div className="mb-4 px-3 py-2.5 rounded-xl bg-[#162234] border border-[#385c8c] text-xs text-[#c7dfff] text-center">
                            Joining operation{' '}
                            <span className="font-mono-code font-bold text-[#8bbcf8] tracking-widest">
                                {inviteRoom}
                            </span>
                        </div>
                    )}

                    <div
                        role="group"
                        aria-label="Operation mode"
                        className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-xl bg-[#16171a] border border-[#34373d]"
                    >
                        <button
                            type="button"
                            aria-pressed={mode === 'create'}
                            onClick={() => { setMode('create'); setError(''); }}
                            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                                mode === 'create'
                                    ? 'bg-[#2e3137] text-[#eff0f1] border border-[#4e535c]'
                                    : 'text-[#9c9ea3] hover:text-[#eff0f1]'
                            }`}
                        >
                            Create Operation
                        </button>
                        <button
                            type="button"
                            aria-pressed={mode === 'join'}
                            onClick={() => { setMode('join'); setError(''); }}
                            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                                mode === 'join'
                                    ? 'bg-[#2e3137] text-[#eff0f1] border border-[#4e535c]'
                                    : 'text-[#9c9ea3] hover:text-[#eff0f1]'
                            }`}
                        >
                            Join Code
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-3.5">
                        <div>
                            <label htmlFor="codename" className="block text-xs font-semibold uppercase tracking-wider text-[#a6a9b0] mb-1.5">
                                Codename
                            </label>
                            <Input
                                id="codename"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="e.g. Viper, Leyla"
                                minLength={2}
                                maxLength={16}
                                required
                                autoFocus
                            />
                        </div>

                        {mode === 'join' && (
                            <div>
                                <label htmlFor="operation-code" className="block text-xs font-semibold uppercase tracking-wider text-[#a6a9b0] mb-1.5">
                                    Operation Code
                                </label>
                                <Input
                                    id="operation-code"
                                    value={roomCode}
                                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                                    placeholder="K7M4KP"
                                    maxLength={6}
                                    required
                                    className="font-mono-code tracking-[0.2em] uppercase"
                                />
                            </div>
                        )}

                        {error && (
                            <p role="alert" className="text-xs text-[#ffb09c] bg-[#2e1915] border border-[#943622] rounded-xl px-3 py-2">
                                {error}
                            </p>
                        )}
                        {!configured && (
                            <p className="text-xs text-[#e8bc6a] bg-[#2c2416] border border-[#6e5629] rounded-xl px-3 py-2">
                                Live server is not connected yet.
                            </p>
                        )}

                        <Button
                            type="submit"
                            size="lg"
                            disabled={
                                !configured ||
                                loading ||
                                username.trim().length < 2 ||
                                (mode === 'join' && !validCode(roomCode))
                            }
                            className="w-full flex items-center justify-between"
                        >
                            <span>
                                {loading
                                    ? 'Connecting...'
                                    : mode === 'create'
                                        ? 'Create New Operation'
                                        : `Enter Operation ${roomCode || ''}`.trim()}
                            </span>
                            <ArrowRight className="w-5 h-5" />
                        </Button>
                    </form>

                    {savedRoom && validCode(savedRoom) && !inviteRoom && (
                        <button
                            type="button"
                            disabled={loading || username.trim().length < 2}
                            onClick={() => enterOperation('join', savedRoom)}
                            className="mt-3 w-full min-h-[42px] px-3 rounded-xl bg-[#162234] border border-[#385c8c] text-xs font-semibold text-[#9cc6ff] hover:bg-[#1c2d45] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Rejoin Operation {savedRoom}
                        </button>
                    )}
                </section>

                <div className="flex justify-center pt-1">
                    <button
                        type="button"
                        onClick={() => setShowRules(true)}
                        className="min-h-[40px] px-3 text-xs font-semibold text-[#9c9ea3] hover:text-[#eff0f1] transition-colors"
                    >
                        How to Play / Nasıl Oynanır <span className="text-[#ff4a1f]">↗</span>
                    </button>
                </div>
            </div>
        </Layout>
    );
};
