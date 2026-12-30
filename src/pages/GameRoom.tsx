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
import { trServer } from '../i18n';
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
    Plus,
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
        <div className="w-full max-w-2xl mx-auto space-y-5" data-enter>
            {/* Lobby Banner */}
            <section className="st-room-banner p-5 sm:p-6">
                <img
                    src={`${import.meta.env.BASE_URL}images/council-banner.webp`}
                    alt=""
                    className="st-room-banner-art"
                />
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <p className="font-mono-code text-[11px] uppercase tracking-[0.2em] text-[#ff8666]">
                            Operasyon Lobisi
                        </p>
                        <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#eff0f1] mt-1">
                            Ajanları Topla
                        </h1>
                        <p className="text-xs text-[#b5b8c0] mt-1.5">
                            Kodu ya da QR’ı paylaş. Bağlantısı kopanlar için boş odalar 15 dk açık kalır.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={onCopyInvite}
                            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-[#16171a]/90 border border-[#4e535c] hover:border-[#ff4a1f] font-mono-code text-lg font-bold tracking-[0.2em] text-[#eff0f1] transition-colors"
                        >
                            <span>{room.roomId}</span>
                            {copied ? <Check className="w-4 h-4 text-[#72cf96]" /> : <Copy className="w-4 h-4 text-[#ff8666]" />}
                        </button>
                        <button
                            type="button"
                            onClick={onOpenQr}
                            aria-label="QR kodu göster"
                            className="w-[44px] h-[44px] rounded-xl bg-[#16171a]/90 border border-[#4e535c] hover:border-[#ff4a1f] grid place-items-center text-[#eff0f1] transition-colors"
                        >
                            <QrCode className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </section>

            {/* Role Lineup Strip */}
            <div className="st-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-code text-[11px] uppercase tracking-wider text-[#9c9ea3]">
                    {players.length < room.minPlayers ? `${previewCount} ajanlık dağılım` : `${players.length} ajanlık dağılım`}
                </span>
                <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-[#162234] border border-[#385c8c] text-[#8bbcf8] font-semibold">
                        {breakdown.guardians} Muhafız
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#2e1915] border border-[#943622] text-[#ff9c82] font-semibold">
                        {breakdown.shadows} Gölge
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#ff4a1f]/20 border border-[#ff4a1f] text-[#ffb6a3] font-semibold">
                        1 Gizli Tehdit
                    </span>
                </div>
            </div>

            {/* Agents Roster */}
            <Card className="p-4 sm:p-5">
                <div className="flex justify-between items-center mb-3.5">
                    <h2 className="font-display font-bold text-lg text-[#eff0f1] flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#ff4a1f]" />
                        Ajanlar ({players.length}/{room.maxPlayers})
                    </h2>
                    {isHost && (
                        <span className="font-mono-code text-[10px] uppercase tracking-wider bg-[#2a2d31] text-[#e8bc6a] border border-[#5c4f33] px-2 py-1 rounded-md">
                            Kurucu Kontrolü
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {players.map((p) => (
                        <div
                            key={p.uid}
                            className={`flex items-center p-2.5 bg-[#1a1c1f] rounded-xl border ${
                                p.uid === myUid ? 'border-[#ff4a1f]/60' : 'border-[#34373d]'
                            } ${p.online ? '' : 'opacity-60'}`}
                        >
                            <div className="w-8 h-8 rounded-lg bg-[#2a2d31] border border-[#454952] flex items-center justify-center mr-3 font-display font-bold text-sm text-[#eff0f1] shrink-0">
                                {p.displayName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-[#eff0f1] truncate">
                                    {p.displayName} {p.uid === myUid && <span className="text-[#e8bc6a] text-xs">(Sen)</span>}
                                </div>
                                {!p.online && <div className="text-[11px] text-[#e8bc6a]">Çevrimdışı</div>}
                            </div>
                            {p.isHost && (
                                <span className="ml-2 font-mono-code text-[10px] text-[#e8bc6a] font-bold">KURUCU</span>
                            )}
                            {p.isBot && (
                                <span className="ml-2 font-mono-code text-[10px] text-[#8bbcf8] bg-[#162234] border border-[#385c8c] px-1.5 py-0.5 rounded">
                                    BOT
                                </span>
                            )}
                            {isHost && p.uid !== myUid && (
                                <button
                                    type="button"
                                    onClick={() => onKick(p.uid)}
                                    disabled={busy}
                                    aria-label={`${p.displayName} adlı ajanı çıkar`}
                                    title={`${p.displayName} adlı ajanı çıkar`}
                                    className="ml-2 w-7 h-7 rounded-lg grid place-items-center text-[#9c9ea3] hover:text-[#ff4a1f] hover:bg-[#2e1915] transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    ))}
                    {Array.from({ length: Math.max(0, room.minPlayers - players.length) }).map((_, i) => (
                        <div
                            key={`empty-${i}`}
                            className="p-3 rounded-xl border border-dashed border-[#363940] flex items-center justify-center text-[#70747d] text-xs font-mono-code"
                        >
                            Boş yer…
                        </div>
                    ))}
                </div>
            </Card>

            {isHost ? (
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
                    <Button
                        size="lg"
                        className="w-full flex items-center justify-center gap-2"
                        disabled={busy || players.length < room.minPlayers}
                        onClick={onStart}
                    >
                        <Play className="w-5 h-5" />
                        Operasyonu Başlat
                    </Button>
                    <Button
                        variant="secondary"
                        size="lg"
                        className="w-full sm:w-auto flex items-center justify-center gap-1.5"
                        onClick={onAddBot}
                        disabled={busy || players.length >= room.maxPlayers}
                    >
                        <Plus className="w-4 h-4" />
                        Yapay Zekâ Ajanı Ekle
                    </Button>
                </div>
            ) : (
                <div className="st-card p-3.5 text-center text-xs font-mono-code text-[#9c9ea3]">
                    Kurucunun operasyonu başlatması bekleniyor…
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
                        navigate('/', {
                            replace: true,
                            state: { notice: joinErr instanceof Error ? joinErr.message : 'Operasyona katılınamadı.' },
                        });
                        return;
                    }
                }
                setSavedRoom('');
                navigate('/', { replace: true, state: { notice: err.message } });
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
            setError(err instanceof Error ? err.message : 'İşlem yapılamadı.');
        } finally {
            setBusy(false);
        }
    }, [busy, snapshot]);

    const handleLeave = async () => {
        if (!snapshot) {
            navigate('/');
            return;
        }
        setBusy(true);
        try {
            await leaveRoom(snapshot.room.roomId, snapshot.room.stage);
        } catch {
            setSavedRoom('');
        } finally {
            setBusy(false);
            navigate('/');
        }
    };

    const handleCopyInvite = async () => {
        if (!snapshot) return;
        try {
            await navigator.clipboard.writeText(inviteUrlFor(snapshot.room.roomId));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError(`Operasyon kodu: ${snapshot.room.roomId}`);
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
                <div className="min-h-[60vh] flex flex-col items-center justify-center text-[#eff0f1]">
                    <Loader2 className="w-9 h-9 animate-spin mb-4 text-[#ff4a1f]" />
                    <h2 className="font-display font-bold text-xl">{code} odasına bağlanılıyor</h2>
                    <p className="text-xs text-[#9c9ea3] mt-1 font-mono-code">Kimlik doğrulanıyor…</p>
                </div>
            </Layout>
        );
    }

    const { room, me, players, logs } = snapshot;
    const atmosphere =
        room.turnPhase === 'game_over'
            ? 'neutral'
            : room.shadowPolicies > room.guardianPolicies
                ? 'shadow'
                : room.guardianPolicies > room.shadowPolicies
                    ? 'guardian'
                    : 'neutral';

    return (
        <Layout atmosphere={atmosphere}>
            <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
            <QrInviteModal
                isOpen={showQr}
                roomId={room.roomId}
                inviteUrl={inviteUrl}
                onClose={() => setShowQr(false)}
            />

            {/* Room Top Bar */}
            <header className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#2e3137] flex-wrap">
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleCopyInvite}
                        aria-label="Davet linkini kopyala"
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#222427] border border-[#3d4149] hover:border-[#ff4a1f] font-mono-code text-xs font-bold tracking-[0.16em] text-[#eff0f1] transition-colors"
                    >
                        {copied ? <Check className="w-3.5 h-3.5 text-[#72cf96]" /> : <Copy className="w-3.5 h-3.5 text-[#ff8666]" />}
                        {room.roomId}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowQr(true)}
                        aria-label="QR davetini aç"
                        className="w-[40px] h-[40px] rounded-xl bg-[#222427] border border-[#3d4149] hover:border-[#ff4a1f] grid place-items-center text-[#c5c8ce] hover:text-white transition-colors"
                    >
                        <QrCode className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowRules(true)}
                        aria-label="Nasıl oynanır"
                        className="w-[40px] h-[40px] rounded-xl bg-[#222427] border border-[#3d4149] hover:border-[#ff4a1f] grid place-items-center text-[#c5c8ce] hover:text-[#e8bc6a] transition-colors"
                    >
                        <HelpCircle className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleToggleSound}
                        aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
                        aria-pressed={soundOn}
                        className="w-[40px] h-[40px] rounded-xl bg-[#222427] border border-[#3d4149] hover:border-[#ff4a1f] grid place-items-center text-[#c5c8ce] hover:text-white transition-colors"
                    >
                        {soundOn ? <Volume2 className="w-4 h-4 text-[#ff8666]" /> : <VolumeX className="w-4 h-4 text-[#70747d]" />}
                    </button>
                </div>

                <div className="flex items-center gap-2.5">
                    <span className={`inline-flex items-center gap-1.5 font-mono-code text-[11px] ${live ? 'text-[#72cf96]' : 'text-[#9c9ea3]'}`}>
                        <span className={`w-2 h-2 rounded-full ${live ? 'bg-[#72cf96]' : 'bg-[#e8bc6a] animate-pulse'}`} />
                        {live ? 'Canlı' : 'Eşitleniyor'}
                    </span>
                    <button
                        type="button"
                        onClick={handleLeave}
                        disabled={busy}
                        className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-[#a6a9b0] hover:text-[#ff4a1f] hover:bg-[#2e1915] transition-colors"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        Çık
                    </button>
                </div>
            </header>

            {error && (
                <div
                    role="alert"
                    className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#2e1915] border border-[#943622] text-xs text-[#ffd2c6] flex items-center justify-between gap-2"
                >
                    <span>{trServer(error)}</span>
                    <button type="button" onClick={() => setError('')} className="text-[#ff9c82] hover:text-white">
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
