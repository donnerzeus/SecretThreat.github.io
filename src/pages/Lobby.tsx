import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    createRoom,
    getSavedRoom,
    joinRoom,
    setSavedAlias,
    setSavedRoom,
    validCode,
} from '../services/gameService';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Layout } from '../components/Layout';
import { RulesModal } from '../components/game/RulesModal';
import { Users, PlusCircle, LogOut, HelpCircle, RotateCcw } from 'lucide-react';

export const Lobby: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const initialNotice = (location.state as { notice?: string } | null)?.notice || '';
    const [roomCode, setRoomCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(initialNotice);
    const [mode, setMode] = useState<'menu' | 'join'>('menu');
    const [showRules, setShowRules] = useState(false);
    const savedRoom = getSavedRoom();

    const handleCreateRoom = async () => {
        if (!user) return;
        setLoading(true);
        setError('');
        try {
            const snap = await createRoom(user.displayName);
            navigate(`/room/${snap.room.roomId}`, { state: { initialSnapshot: snap } });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to create operation.');
        } finally {
            setLoading(false);
        }
    };

    const handleJoin = async (code: string) => {
        if (!user) return;
        const clean = code.trim().toUpperCase();
        if (!validCode(clean)) {
            setError('Enter a valid 4–6 character operation code.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const snap = await joinRoom(clean, user.displayName);
            navigate(`/room/${snap.room.roomId}`, { state: { initialSnapshot: snap } });
        } catch (err) {
            setSavedRoom('');
            setError(err instanceof Error ? err.message : 'Failed to join operation.');
        } finally {
            setLoading(false);
        }
    };

    const handleJoinSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await handleJoin(roomCode);
    };

    const handleLogout = () => {
        setSavedAlias('');
        setSavedRoom('');
        navigate('/');
    };

    if (!user) return null;

    return (
        <Layout>
            <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />

            <div className="flex flex-col items-center justify-center min-h-[65vh]">
                <div className="mb-8 text-center">
                    <h2 className="text-3xl font-bold text-white mb-2">Welcome, Agent {user.displayName}</h2>
                    <p className="text-slate-400">Choose your mission.</p>
                </div>

                <Card className="w-full max-w-md space-y-4">
                    {error && (
                        <p role="alert" className="text-sm text-red-300 bg-red-950/50 border border-red-800/60 rounded-lg px-3 py-2">
                            {error}
                        </p>
                    )}

                    {mode === 'menu' ? (
                        <div className="space-y-4">
                            {savedRoom && validCode(savedRoom) && (
                                <Button
                                    onClick={() => handleJoin(savedRoom)}
                                    variant="secondary"
                                    className="w-full flex items-center justify-center gap-2 border border-blue-500/40"
                                    disabled={loading}
                                >
                                    <RotateCcw className="w-4 h-4" />
                                    Rejoin Operation {savedRoom}
                                </Button>
                            )}

                            <Button
                                onClick={handleCreateRoom}
                                className="w-full flex items-center justify-center gap-2"
                                size="lg"
                                disabled={loading}
                            >
                                <PlusCircle className="w-5 h-5" />
                                {loading ? 'Creating...' : 'Create New Operation'}
                            </Button>

                            <div className="relative flex py-2 items-center">
                                <div className="flex-grow border-t border-slate-700"></div>
                                <span className="flex-shrink-0 mx-4 text-slate-500 text-sm">OR</span>
                                <div className="flex-grow border-t border-slate-700"></div>
                            </div>

                            <Button
                                onClick={() => { setError(''); setMode('join'); }}
                                variant="secondary"
                                className="w-full flex items-center justify-center gap-2"
                                size="lg"
                            >
                                <Users className="w-5 h-5" />
                                Join Existing Operation
                            </Button>
                        </div>
                    ) : (
                        <form onSubmit={handleJoinSubmit} className="space-y-4">
                            <div>
                                <label htmlFor="operation-code" className="block text-sm font-medium text-slate-400 mb-2">
                                    Operation Code
                                </label>
                                <Input
                                    id="operation-code"
                                    value={roomCode}
                                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                                    placeholder="e.g. K7M4KP"
                                    maxLength={6}
                                    className="text-center text-2xl tracking-widest uppercase font-mono"
                                    autoFocus
                                />
                            </div>
                            <div className="flex gap-3">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => { setError(''); setMode('menu'); }}
                                    className="flex-1"
                                >
                                    Back
                                </Button>
                                <Button
                                    type="submit"
                                    className="flex-[2]"
                                    disabled={loading || !validCode(roomCode)}
                                >
                                    {loading ? 'Connecting...' : 'Join Operation'}
                                </Button>
                            </div>
                        </form>
                    )}
                </Card>

                <div className="mt-8 flex items-center gap-4">
                    <Button
                        variant="ghost"
                        className="text-slate-400 hover:text-yellow-400"
                        onClick={() => setShowRules(true)}
                    >
                        <HelpCircle className="w-4 h-4 mr-2" />
                        Rules / Kurallar
                    </Button>
                    <Button
                        variant="ghost"
                        className="text-slate-500 hover:text-red-400"
                        onClick={handleLogout}
                    >
                        <LogOut className="w-4 h-4 mr-2" />
                        Change Alias
                    </Button>
                </div>
            </div>
        </Layout>
    );
};
