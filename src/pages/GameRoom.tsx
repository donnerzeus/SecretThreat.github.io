import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
    addBot,
    joinRoom,
    kickPlayer,
    leaveRoom,
    roleCountsFor,
    setSavedRoom,
    startGame,
    syncRoom,
} from '../services/gameService';
import { GameError, watchRoom } from '../services/supabase';
import type { GameSnapshot, Player, Room } from '../types';
import { Layout } from '../components/Layout';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { GameBoard } from '../components/game/GameBoard';
import { QrInviteModal } from '../components/game/QrInviteModal';
import { RulesModal } from '../components/game/RulesModal';
import { isSoundEnabled, setSoundEnabled, useGameSounds } from '../hooks/useGameSounds';
import {
    Users,
    Copy,
    Check,
    Play,
    Loader2,
    QrCode,
    HelpCircle,
    Volume2,
    VolumeX,
    LogOut,
    X,
} from 'lucide-react';

const inviteUrlFor = (code: string) => {
    const url = new URL(window.location.href);
    url.hash = '';
    url.search = `?room=${code}`;
    return url.href;
};

interface GameLobbyProps {
    room: Room;
    players: Player[];
    myUid: string;
    isHost: boolean;
    busy: boolean;
    onStart: () => Promise<void>;
    onAddBot: () => Promise<void>;
    onKick: (uid: string) => Promise<void>;
    onOpenQr: () => void;
    onCopyInvite: () => Promise<void>;
    copied: boolean;
}

const GameLobby: React.FC<GameLobbyProps> = ({
    room,
    players,
    myUid,
    isHost,
    busy,
    onStart,
    onAddBot,
    onKick,
    onOpenQr,
    onCopyInvite,
    copied,
}) => {
    const previewCount = Math.max(room.minPlayers, Math.min(room.maxPlayers, players.length));
    const breakdown = roleCountsFor(previewCount);

    return (
        <div className="w-full max-w-2xl mx-auto space-y-6">
            <div className="text-center space-y-3">
                <h2 className="text-xl text-slate-400 uppercase tracking-widest">Operation Lobby</h2>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                    <div className="text-4xl sm:text-5xl font-mono font-bold tracking-[0.18em] text-blue-400">
                        {room.roomId}
                    </div>
                    <Button variant="ghost" size="sm" onClick={onCopyInvite} title="Copy invite link" aria-label="Copy invite link">
                        {copied ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5" />}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={onOpenQr} title="Show QR Code" aria-label="Show QR Code">
                        <QrCode className="w-5 h-5" />
                    </Button>
                </div>
                <p className="text-sm text-slate-400">
                    Share the code or QR with agents. Empty rooms stay open 15 min for disconnects.
                </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                    {players.length < room.minPlayers ? `${previewCount}-agent preview:` : `${players.length} agents:`}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-blue-950/70 border border-blue-700/60 text-blue-300 font-semibold">
                    {breakdown.guardians} Guardians
                </span>
                <span className="px-2.5 py-1 rounded-full bg-red-950/70 border border-red-800/60 text-red-300 font-semibold">
                    {breakdown.shadows} {breakdown.shadows === 1 ? 'Shadow' : 'Shadows'}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-red-900/70 border border-red-500/70 text-red-100 font-semibold">
                    1 Secret Threat
                </span>
            </div>

            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold flex items-center gap-2">
                        <Users className="w-5 h-5" />
                        Agents ({players.length}/{room.maxPlayers})
                    </h3>
                    {isHost && (
                        <span className="text-xs bg-blue-900/50 text-blue-300 px-2 py-1 rounded">
                            You are the Host
                        </span>
                    )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {players.map((p) => (
                        <div
                            key={p.uid}
                            className={`flex items-center p-3 bg-slate-900/50 rounded-lg border border-slate-700/60 ${
                                p.online ? '' : 'opacity-60'
                            }`}
                        >
                            <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center mr-3 font-bold text-slate-200 shrink-0">
                                {p.displayName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="font-medium truncate">
                                    {p.displayName} {p.uid === myUid && <span className="text-yellow-400 text-xs">(You)</span>}
                                </div>
                                {!p.online && <div className="text-[11px] text-amber-400">Offline</div>}
                            </div>
                            {p.isHost && <span className="ml-2 text-xs text-yellow-500 font-bold">HOST</span>}
                            {p.isBot && <span className="ml-2 text-xs text-blue-400 border border-blue-500/60 px-1.5 rounded">BOT</span>}
                            {isHost && p.uid !== myUid && (
                                <button
                                    type="button"
                                    onClick={() => onKick(p.uid)}
                                    disabled={busy}
                                    aria-label={`Remove ${p.displayName}`}
                                    title={`Remove ${p.displayName}`}
                                    className="ml-2 p-1 rounded text-slate-400 hover:text-red-400 hover:bg-red-950/50 transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    ))}
                    {Array.from({ length: Math.max(0, room.minPlayers - players.length) }).map((_, i) => (
                        <div key={`empty-${i}`} className="p-3 rounded-lg border border-dashed border-slate-700 flex items-center justify-center text-slate-500 text-sm">
                            Waiting for agent...
                        </div>
                    ))}
                </div>
            </Card>

            {isHost ? (
                <div className="space-y-3">
                    <Button
                        className="w-full py-4 text-xl flex items-center justify-center gap-2"
                        disabled={busy || players.length < room.minPlayers}
                        onClick={onStart}
                    >
                        <Play className="w-6 h-6" />
                        Initialize Operation
                    </Button>
                    <Button
                        variant="ghost"
                        className="w-full text-slate-300 hover:text-white border border-slate-700/70"
                        onClick={onAddBot}
                        disabled={busy || players.length >= room.maxPlayers}
                    >
                        + Add AI Agent
                    </Button>
                </div>
            ) : (
                <div className="text-center text-slate-400 animate-pulse">
                    Waiting for host to initiate operation...
                </div>
            )}
        </div>
    );
};

export const GameRoom: React.FC = () => {
    const { roomId } = useParams<{ roomId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();

    const initialSnap = (location.state as { initialSnapshot?: GameSnapshot } | null)?.initialSnapshot ?? null;
    const [snapshot, setSnapshot] = useState<GameSnapshot | null>(
        initialSnap?.room.roomId === roomId?.toUpperCase() ? initialSnap : null,
    );
    const [live, setLive] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [showQr, setShowQr] = useState(false);
    const [showRules, setShowRules] = useState(false);
    const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

    const lastSyncRef = useRef(0);
    const syncingRef = useRef(false);
    const code = (roomId || '').trim().toUpperCase();

    useGameSounds(snapshot?.room ?? null, snapshot?.logs ?? [], !soundOn);

    const refresh = useCallback(async (allowJoin = false) => {
        if (!code || !user || syncingRef.current) return;
        syncingRef.current = true;
        lastSyncRef.current = Date.now();
        try {
            const snap = await syncRoom(code);
            setSnapshot(snap);
            setSavedRoom(snap.room.roomId);
            if (snap.notice) setError(snap.notice);
        } catch (err) {
            if (err instanceof GameError && err.business) {
                if (allowJoin && err.message.includes('not part of this operation')) {
                    try {
                        const joined = await joinRoom(code, user.displayName);
                        setSnapshot(joined);
                        setSavedRoom(joined.room.roomId);
                        return;
                    } catch (joinErr) {
                        setSavedRoom('');
                        navigate('/lobby', {
                            replace: true,
                            state: { notice: joinErr instanceof Error ? joinErr.message : 'Could not join operation.' },
                        });
                        return;
                    }
                }
                setSavedRoom('');
                navigate('/lobby', { replace: true, state: { notice: err.message } });
            } else {
                setLive(false);
            }
        } finally {
            syncingRef.current = false;
        }
    }, [code, navigate, user]);

    useEffect(() => {
        if (!code || !user) return;
        void refresh(true);
        const unsub = watchRoom(
            code,
            () => void refresh(false),
            (connected) => {
                setLive(connected);
                if (connected) void refresh(false);
            },
        );
        return unsub;
    }, [code, user, refresh]);

    useEffect(() => {
        const timer = window.setInterval(() => {
            if (!snapshot) return;
            const interval = live ? (snapshot.room.status === 'lobby' ? 5000 : 24000) : 3500;
            if (Date.now() - lastSyncRef.current > interval) {
                void refresh(false);
            }
        }, 1000);
        return () => window.clearInterval(timer);
    }, [live, refresh, snapshot]);

    const runAction = useCallback(async (fn: (stage: number) => Promise<GameSnapshot>) => {
        if (!snapshot || busy) return;
        setBusy(true);
        setError('');
        try {
            const next = await fn(snapshot.room.stage);
            setSnapshot(next);
            if (next.notice) setError(next.notice);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Action failed.');
        } finally {
            setBusy(false);
        }
    }, [busy, snapshot]);

    const handleLeave = async () => {
        if (!snapshot) {
            navigate('/lobby');
            return;
        }
        setBusy(true);
        try {
            await leaveRoom(snapshot.room.roomId, snapshot.room.stage);
        } catch {
            setSavedRoom('');
        } finally {
            setBusy(false);
            navigate('/lobby');
        }
    };

    const handleCopyInvite = async () => {
        if (!snapshot) return;
        try {
            await navigator.clipboard.writeText(inviteUrlFor(snapshot.room.roomId));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError(`Operation code: ${snapshot.room.roomId}`);
        }
    };

    const handleToggleSound = () => {
        const next = !soundOn;
        setSoundOn(next);
        setSoundEnabled(next);
    };

    const inviteUrl = useMemo(() => (snapshot ? inviteUrlFor(snapshot.room.roomId) : ''), [snapshot]);

    if (!snapshot) {
        return (
            <Layout>
                <div className="min-h-[50vh] flex flex-col items-center justify-center text-white">
                    <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
                    <div className="text-center">
                        <h2 className="text-2xl font-bold mb-2">Loading Operation...</h2>
                        <p className="text-slate-400">Connecting to secure channel {code}</p>
                    </div>
                </div>
            </Layout>
        );
    }

    const { room, me, players, logs } = snapshot;

    const getAtmosphereClass = () => {
        if (room.turnPhase === 'game_over') return 'bg-slate-900';
        if (room.shadowPolicies > room.guardianPolicies) {
            return 'bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 shadow-[inset_0_0_100px_rgba(220,38,38,0.2)]';
        }
        if (room.guardianPolicies > room.shadowPolicies) {
            return 'bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 shadow-[inset_0_0_100px_rgba(37,99,235,0.2)]';
        }
        return '';
    };

    return (
        <Layout className={getAtmosphereClass()}>
            <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
            <QrInviteModal
                isOpen={showQr}
                roomId={room.roomId}
                inviteUrl={inviteUrl}
                onClose={() => setShowQr(false)}
            />

            {/* Room Top Bar */}
            <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800/80 flex-wrap">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-xs font-mono font-bold tracking-widest text-blue-300 hover:border-blue-500"
                    >
                        {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {room.roomId}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowQr(true)}
                        aria-label="Open QR invite"
                        className="p-2 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500"
                    >
                        <QrCode className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowRules(true)}
                        aria-label="How to Play"
                        className="p-2 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-yellow-400 hover:border-slate-500"
                    >
                        <HelpCircle className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleToggleSound}
                        aria-label={soundOn ? 'Mute audio' : 'Enable audio'}
                        aria-pressed={soundOn}
                        className="p-2 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500"
                    >
                        {soundOn ? <Volume2 className="w-4 h-4 text-blue-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
                    </button>
                </div>

                <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${live ? 'text-green-400' : 'text-slate-400'}`}>
                        <span className={`w-2 h-2 rounded-full ${live ? 'bg-green-400' : 'bg-amber-400 animate-pulse'}`} />
                        {live ? 'Live' : 'Syncing'}
                    </span>
                    <button
                        type="button"
                        onClick={handleLeave}
                        disabled={busy}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-red-400 px-2 py-1.5"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        Leave
                    </button>
                </div>
            </div>

            {error && (
                <div
                    role="alert"
                    className="mb-4 px-4 py-2.5 rounded-lg bg-red-950/60 border border-red-700/60 text-sm text-red-200 flex items-center justify-between gap-2"
                >
                    <span>{error}</span>
                    <button type="button" onClick={() => setError('')} className="text-red-300 hover:text-white">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {room.status === 'lobby' ? (
                <GameLobby
                    room={room}
                    players={players}
                    myUid={me.uid}
                    isHost={me.isHost}
                    busy={busy}
                    onStart={() => runAction((stage) => startGame(room.roomId, stage))}
                    onAddBot={() => runAction((stage) => addBot(room.roomId, stage))}
                    onKick={(uid) => runAction((stage) => kickPlayer(room.roomId, uid, stage))}
                    onOpenQr={() => setShowQr(true)}
                    onCopyInvite={handleCopyInvite}
                    copied={copied}
                />
            ) : (
                <GameBoard
                    room={room}
                    me={me}
                    players={players}
                    logs={logs}
                    busy={busy}
                    onAction={runAction}
                    onLeave={handleLeave}
                />
            )}
        </Layout>
    );
};
