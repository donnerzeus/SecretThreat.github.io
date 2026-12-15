import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Skull, RotateCcw, Eye } from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import type { GameLog, GameSnapshot, MeState, Player, PolicyType, Room, VoteChoice } from '../../types';
import { Card } from '../ui/Card';
import { RoleModal } from './RoleModal';
import { Button } from '../ui/Button';
import { ActionLog } from './ActionLog';
import {
    canNominate,
    discardPolicy,
    endInvestigation,
    endPeek,
    forceEndVoting,
    nominateChancellor,
    performExecution,
    performInvestigate,
    performSpecialElection,
    processVotingResults,
    requestVeto,
    resetGame,
    respondToVeto,
    shadowPowerLabel,
    voteOnGovernment,
} from '../../services/gameService';

interface GameBoardProps {
    room: Room;
    me: MeState;
    players: Player[];
    logs: GameLog[];
    busy: boolean;
    onAction: (fn: (stage: number) => Promise<GameSnapshot>) => Promise<void>;
    onLeave: () => Promise<void>;
}

const PHASE_TITLES: Record<Room['turnPhase'], string> = {
    nominating: 'Chancellor Nomination',
    voting: 'Government Election',
    voting_results: 'Election Results',
    legislating_president: 'Presidential Legislation',
    legislating_chancellor: 'Chancellor Legislation',
    veto_requested: 'Veto Requested',
    pp_investigate: 'Investigate Loyalty',
    pp_investigate_result: 'Investigation Report',
    pp_execution: 'Executive Execution',
    pp_special_election: 'Special Election',
    pp_peek: 'Policy Peek',
    game_over: 'Operation Complete',
};

export const GameBoard: React.FC<GameBoardProps> = ({ room, me, players, logs, busy, onAction, onLeave }) => {
    const myRole = me.role || 'Guardian';
    const myTeam = me.team || 'Guardians';
    const isPresident = room.currentPresidentUid === me.uid;
    const isChancellor = room.currentChancellorUid === me.uid;
    const presidentPlayer = players.find((p) => p.uid === room.currentPresidentUid);
    const chancellorPlayer = players.find((p) => p.uid === (room.currentChancellorUid || room.currentChancellorCandidateUid));
    const canProceedVote = isPresident || (Boolean(presidentPlayer?.isBot) && me.isHost);

    const [dossierOpen, setDossierOpen] = useState(true);
    const [showTutorial, setShowTutorial] = useState(() => localStorage.getItem('st_showTutorial') !== 'false');

    const toggleTutorial = () => {
        const next = !showTutorial;
        setShowTutorial(next);
        localStorage.setItem('st_showTutorial', String(next));
    };

    // Auto-hide secret dossier if tab loses focus so bystanders cannot peek
    useEffect(() => {
        const onVis = () => {
            if (document.hidden) setDossierOpen(false);
        };
        document.addEventListener('visibilitychange', onVis);
        return () => document.removeEventListener('visibilitychange', onVis);
    }, []);

    const intel = useMemo(() => {
        const teammates: string[] = [];
        let secretThreatName: string | undefined;
        for (const p of players) {
            if (!p.role || p.uid === me.uid) continue;
            if (p.role === 'SecretThreat') {
                secretThreatName = p.displayName;
            } else if (!me.isAlive) {
                teammates.push(`${p.displayName} (${p.role})`);
            } else if (p.role === 'Shadow') {
                teammates.push(p.displayName);
            }
        }
        return { teammates, secretThreatName };
    }, [me.isAlive, me.uid, players]);

    useEffect(() => {
        if (room.turnPhase === 'game_over') {
            const end = Date.now() + 2400;
            const frame = () => {
                const colors = room.winner === 'Guardians' ? ['#5b9cf0', '#8bbcf8'] : ['#ff4a1f', '#ff8666'];
                confetti({ particleCount: 2, angle: 60, spread: 55, origin: { x: 0 }, colors });
                confetti({ particleCount: 2, angle: 120, spread: 55, origin: { x: 1 }, colors });
                if (Date.now() < end) requestAnimationFrame(frame);
            };
            frame();
        } else if (room.turnPhase === 'legislating_president') {
            confetti({ particleCount: 65, spread: 60, origin: { y: 0.6 }, colors: ['#5b9cf0', '#eff0f1', '#ff4a1f'] });
        }
    }, [room.turnPhase, room.winner]);

    const handleExecution = (targetUid: string, targetName: string) => {
        if (window.confirm(`Execute ${targetName}? This cannot be undone.`)) {
            void onAction((stage) => performExecution(room.roomId, targetUid, stage));
        }
    };

    if (room.turnPhase === 'game_over') {
        const guardianWin = room.winner === 'Guardians';
        return (
            <div className="w-full max-w-4xl mx-auto space-y-5" data-enter>
                <section
                    className={`st-room-banner p-6 sm:p-8 text-center ${
                        guardianWin ? 'border-[#5b9cf0]' : 'border-[#ff4a1f]'
                    }`}
                >
                    <img
                        src={`${import.meta.env.BASE_URL}images/council-banner.webp`}
                        alt=""
                        className="st-room-banner-art"
                    />
                    <p className="font-mono-code text-xs uppercase tracking-[0.22em] text-[#e8bc6a]">
                        Operation Concluded
                    </p>
                    <h1
                        className={`font-display font-bold text-4xl sm:text-5xl uppercase mt-1 ${
                            guardianWin ? 'text-[#8bbcf8]' : 'text-[#ff4a1f]'
                        }`}
                    >
                        {room.winner} WIN!
                    </h1>
                    <p className="text-sm text-[#d0d3da] mt-2">{room.winReason || 'The operation has ended.'}</p>
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-4">
                        <Card className="p-4 sm:p-5">
                            <h2 className="font-display font-bold text-lg text-[#eff0f1] mb-3">Mission Report</h2>
                            <div className="grid grid-cols-2 gap-3 text-center">
                                <div className="p-3 rounded-xl bg-[#162234] border border-[#385c8c]">
                                    <div className="font-mono-code text-[10px] uppercase text-[#8bbcf8]">Guardians</div>
                                    <div className="font-display font-bold text-2xl text-white mt-0.5">{room.guardianPolicies} / 5</div>
                                </div>
                                <div className="p-3 rounded-xl bg-[#2e1915] border border-[#943622]">
                                    <div className="font-mono-code text-[10px] uppercase text-[#ff9c82]">Shadows</div>
                                    <div className="font-display font-bold text-2xl text-white mt-0.5">{room.shadowPolicies} / 6</div>
                                </div>
                            </div>
                        </Card>
                        <ActionLog logs={logs} />
                    </div>

                    <Card className="p-4 sm:p-5">
                        <h2 className="font-display font-bold text-lg text-[#eff0f1] mb-3">Operative Identities</h2>
                        <div className="space-y-2">
                            {players.map((p) => (
                                <div key={p.uid} className="flex items-center justify-between gap-2 bg-[#1a1c1f] border border-[#34373d] px-3 py-2.5 rounded-xl">
                                    <span className={`text-sm font-semibold truncate ${p.isAlive ? 'text-[#eff0f1]' : 'text-[#7f838c] line-through'}`}>
                                        {p.displayName} {p.isBot && <span className="font-mono-code text-[10px] text-[#8bbcf8]">BOT</span>}
                                    </span>
                                    {p.role && (
                                        <span
                                            className={`font-mono-code text-[10px] font-bold px-2 py-1 rounded-md shrink-0 ${
                                                p.role === 'SecretThreat'
                                                    ? 'bg-[#ff4a1f]/25 text-[#ffb6a3] border border-[#ff4a1f]'
                                                    : p.team === 'Shadows'
                                                        ? 'bg-[#2e1915] text-[#ff9c82] border border-[#943622]'
                                                        : 'bg-[#162234] text-[#8bbcf8] border border-[#385c8c]'
                                            }`}
                                        >
                                            {p.role === 'SecretThreat' ? 'SECRET THREAT' : p.role.toUpperCase()}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                    {me.isHost && (
                        <Button
                            onClick={() => onAction((stage) => resetGame(room.roomId, stage))}
                            disabled={busy}
                            size="lg"
                            className="w-full sm:w-auto px-8 flex items-center justify-center gap-2"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Play Again
                        </Button>
                    )}
                    <Button variant="secondary" onClick={onLeave} disabled={busy} size="lg" className="w-full sm:w-auto px-8">
                        Return to Lobby
                    </Button>
                </div>
            </div>
        );
    }

    const hint = (() => {
        if (room.turnPhase === 'nominating' && isPresident) return 'Choose an eligible Chancellor candidate. Discuss face-to-face before locking in.';
        if (room.turnPhase === 'voting' && !isPresident && me.isAlive) return 'Vote JA if you trust this pair, or NEIN to reject. Ballots reveal together.';
        if (room.turnPhase === 'legislating_president' && isPresident) return 'Discard 1 policy. The remaining 2 pass secretly to the Chancellor.';
        if (room.turnPhase === 'legislating_chancellor' && isChancellor) return 'Discard 1 policy. The remaining policy is enacted immediately.';
        if (room.turnPhase === 'pp_investigate' && isPresident) return 'Inspect one agent to privately learn their team (Guardian or Shadow).';
        if (room.turnPhase === 'pp_execution' && isPresident) return 'Eliminate an agent. Executing the Secret Threat wins immediately for Guardians.';
        return null;
    })();

    return (
        <div className="w-full space-y-4 pb-8" data-enter>
            {me.role && (
                <RoleModal
                    isOpen={dossierOpen}
                    role={myRole}
                    team={myTeam}
                    teammates={intel.teammates}
                    secretThreatName={intel.secretThreatName}
                    isDead={!me.isAlive}
                    onClose={() => setDossierOpen(false)}
                />
            )}

            {/* Cinematic Active Phase Banner + Telemetry Strip */}
            <section className="st-room-banner">
                <img
                    src={`${import.meta.env.BASE_URL}images/council-banner.webp`}
                    alt=""
                    className="st-room-banner-art"
                />
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="font-mono-code text-[10px] uppercase tracking-[0.18em] text-[#ff8666]">
                                Active Phase
                            </span>
                            {presidentPlayer && (
                                <span className="font-mono-code text-[10px] px-2 py-0.5 rounded bg-[#2c2416] border border-[#6e5629] text-[#e8bc6a]">
                                    PRES · {presidentPlayer.displayName}
                                </span>
                            )}
                            {chancellorPlayer && (
                                <span className="font-mono-code text-[10px] px-2 py-0.5 rounded bg-[#162234] border border-[#385c8c] text-[#8bbcf8]">
                                    CHAN · {chancellorPlayer.displayName}
                                </span>
                            )}
                        </div>
                        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#eff0f1] leading-tight">
                            {PHASE_TITLES[room.turnPhase]}
                        </h1>
                    </div>

                    {me.role && (
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setDossierOpen(true)}
                            className="inline-flex items-center justify-center gap-2 shrink-0 border-[#595e69]"
                        >
                            <Eye className="w-4 h-4 text-[#ff4a1f]" />
                            <span>{me.isAlive ? 'Secret Dossier' : 'Ghost Intel'}</span>
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-4 border-t border-[#373a40] bg-[#16171a]/85 text-center divide-x divide-[#2d3036]">
                    <div className="py-2 px-1">
                        <div className="font-mono-code text-[9px] uppercase text-[#8f939c]">Tracker</div>
                        <div className="flex justify-center gap-1 mt-1">
                            {[0, 1, 2].map((i) => (
                                <span
                                    key={i}
                                    className={`w-2.5 h-2.5 rounded-full ${i < room.electionTracker ? 'bg-[#ff4a1f]' : 'bg-[#363940]'}`}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="py-2 px-1">
                        <div className="font-mono-code text-[9px] uppercase text-[#8f939c]">Deck</div>
                        <div className="font-mono-code text-sm font-bold text-[#eff0f1]">{room.deckCount}</div>
                    </div>
                    <div className="py-2 px-1">
                        <div className="font-mono-code text-[9px] uppercase text-[#8f939c]">Discard</div>
                        <div className="font-mono-code text-sm font-bold text-[#eff0f1]">{room.discardCount}</div>
                    </div>
                    <div className="py-2 px-1">
                        <div className="font-mono-code text-[9px] uppercase text-[#8f939c]">Veto</div>
                        <div className={`font-mono-code text-[11px] font-bold mt-0.5 ${room.vetoPowerUnlocked ? 'text-[#72cf96]' : 'text-[#70747d]'}`}>
                            {room.vetoPowerUnlocked ? 'READY' : 'LOCKED'}
                        </div>
                    </div>
                </div>
            </section>

            {!me.isAlive && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#2e1915] border border-[#943622] text-xs text-[#ffd2c6] text-center">
                    Ghost Mode active — you were eliminated. Tap Ghost Intel to view all roles silently.
                </div>
            )}

            {hint && (
                showTutorial ? (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#162234]/90 border-l-2 border-[#5b9cf0] flex items-center justify-between gap-3">
                        <p className="text-xs text-[#d6e7ff] leading-relaxed">{hint}</p>
                        <button
                            type="button"
                            onClick={toggleTutorial}
                            className="text-xs text-[#8bbcf8] hover:text-white shrink-0 px-1"
                            aria-label="Hide hints"
                        >
                            ✕
                        </button>
                    </div>
                ) : (
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={toggleTutorial}
                            className="text-[11px] font-mono-code text-[#8f939c] hover:text-[#eff0f1]"
                        >
                            Show tactical hint
                        </button>
                    </div>
                )
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    {/* Primary Action Panel FIRST on mobile for immediate playability */}
                    <Card className="p-4 sm:p-6 border-[#4a4e57]">
                        <h2 className="sr-only">{PHASE_TITLES[room.turnPhase]}</h2>

                        {/* Nominating */}
                        {room.turnPhase === 'nominating' && (
                            isPresident ? (
                                <div className="space-y-3.5">
                                    <p className="text-sm text-[#c5c8ce] text-center">
                                        Select an eligible Chancellor candidate
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {players.map((p) => {
                                            if (p.uid === me.uid || !p.isAlive) return null;
                                            const eligible = canNominate(room, p.uid);
                                            return (
                                                <Button
                                                    key={p.uid}
                                                    variant="secondary"
                                                    disabled={busy || !eligible}
                                                    onClick={() => onAction((stage) => nominateChancellor(room.roomId, p.uid, stage))}
                                                >
                                                    {p.displayName}
                                                    {!eligible && ' (Term)'}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-[#a6a9b0] text-center py-4">
                                    Waiting for President <strong className="text-[#e8bc6a]">{presidentPlayer?.displayName}</strong> to nominate a Chancellor…
                                </p>
                            )
                        )}

                        {/* Voting */}
                        {room.turnPhase === 'voting' && (
                            <div className="space-y-4 text-center">
                                <p className="text-base text-[#d0d3da]">
                                    Chancellor Candidate:{' '}
                                    <strong className="text-[#e8bc6a]">
                                        {players.find((p) => p.uid === room.currentChancellorCandidateUid)?.displayName}
                                    </strong>
                                </p>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {players.map((p) => {
                                        if (!p.isAlive || p.uid === room.currentPresidentUid) return null;
                                        const hasVoted = room.votedUids.includes(p.uid);
                                        return (
                                            <div
                                                key={p.uid}
                                                className={`p-2 rounded-xl border ${
                                                    hasVoted
                                                        ? 'bg-[#172a20] border-[#3d7a56]'
                                                        : 'bg-[#1a1c1f] border-[#34373d]'
                                                }`}
                                            >
                                                <div className="text-xs font-semibold text-[#eff0f1] truncate">{p.displayName}</div>
                                                <div className={`font-mono-code text-[10px] uppercase mt-0.5 ${hasVoted ? 'text-[#72cf96]' : 'text-[#70747d]'}`}>
                                                    {hasVoted ? 'Voted' : 'Waiting'}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {isPresident ? (
                                    <div className="p-3 rounded-xl bg-[#1a1c1f] border border-[#34373d] text-xs text-[#a6a9b0]">
                                        As President, you do not vote in this election. Waiting for agents…
                                    </div>
                                ) : !me.isAlive ? (
                                    <p className="text-xs text-[#9c9ea3]">Eliminated agents cannot vote.</p>
                                ) : (
                                    <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                                        {(['yes', 'no'] as VoteChoice[]).map((choice) => {
                                            const picked = room.myVote === choice;
                                            const locked = Boolean(room.myVote) || busy;
                                            return (
                                                <Button
                                                    key={choice}
                                                    size="lg"
                                                    disabled={locked}
                                                    onClick={() => onAction((stage) => voteOnGovernment(room.roomId, choice, stage))}
                                                    className={
                                                        choice === 'yes'
                                                            ? `bg-[#254877] hover:bg-[#315d99] text-[#eff0f1] border-[#5b9cf0] ${picked ? 'ring-2 ring-[#8bbcf8]' : ''}`
                                                            : `bg-[#9c2b12] hover:bg-[#bd3517] text-[#eff0f1] border-[#ff4a1f] ${picked ? 'ring-2 ring-[#ff8666]' : ''}`
                                                    }
                                                >
                                                    {choice === 'yes'
                                                        ? picked ? 'VOTED JA!' : 'JA! (Yes)'
                                                        : picked ? 'VOTED NEIN!' : 'NEIN! (No)'}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                )}

                                {me.isHost && (
                                    <div className="pt-3 border-t border-[#303339]">
                                        <button
                                            type="button"
                                            disabled={busy}
                                            className="text-xs font-semibold text-[#ff8666] hover:text-[#ff4a1f] py-1.5"
                                            onClick={() => {
                                                if (window.confirm("Count missing votes as 'NEIN' and close voting?")) {
                                                    void onAction((stage) => forceEndVoting(room.roomId, stage));
                                                }
                                            }}
                                        >
                                            Force End Voting (Host)
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Voting Results */}
                        {room.turnPhase === 'voting_results' && (
                            <div className="space-y-5 text-center">
                                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 justify-items-center">
                                    {players.map((p, index) => {
                                        if (!p.isAlive) return null;
                                        const isPres = p.uid === room.currentPresidentUid;
                                        const vote = room.votes[p.uid];
                                        return (
                                            <div key={p.uid} className="flex flex-col items-center gap-1.5 w-full">
                                                <div className="text-xs font-semibold text-[#eff0f1] truncate max-w-[84px]">
                                                    {p.displayName}
                                                </div>
                                                <motion.div
                                                    initial={{ rotateY: 180, opacity: 0 }}
                                                    animate={{ rotateY: 0, opacity: 1 }}
                                                    transition={{ delay: index * 0.1, duration: 0.3 }}
                                                    className={`w-full max-w-[78px] h-20 rounded-xl border-2 flex items-center justify-center font-display font-bold text-base ${
                                                        isPres
                                                            ? 'bg-[#2c2416] border-[#e8bc6a] text-[#e8bc6a]'
                                                            : vote === 'yes'
                                                                ? 'bg-[#162234] border-[#5b9cf0] text-[#8bbcf8]'
                                                                : 'bg-[#2e1915] border-[#ff4a1f] text-[#ff8666]'
                                                    }`}
                                                >
                                                    {isPres ? 'PRES' : vote === 'yes' ? 'JA!' : 'NEIN!'}
                                                </motion.div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {canProceedVote ? (
                                    <Button
                                        onClick={() => onAction((stage) => processVotingResults(room.roomId, stage))}
                                        disabled={busy}
                                        size="lg"
                                        className="w-full sm:w-auto px-10"
                                    >
                                        Proceed
                                    </Button>
                                ) : (
                                    <p className="text-xs font-mono-code text-[#9c9ea3]">
                                        Waiting for {presidentPlayer?.displayName} to proceed…
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Legislating */}
                        {(room.turnPhase === 'legislating_president' || room.turnPhase === 'legislating_chancellor') && (
                            <div className="space-y-4 text-center">
                                {((room.turnPhase === 'legislating_president' && isPresident) ||
                                    (room.turnPhase === 'legislating_chancellor' && isChancellor)) ? (
                                    <>
                                        {room.turnPhase === 'legislating_chancellor' && room.vetoPowerUnlocked && (
                                            <div>
                                                <Button
                                                    variant="danger"
                                                    size="sm"
                                                    disabled={busy}
                                                    onClick={() => onAction((stage) => requestVeto(room.roomId, stage))}
                                                >
                                                    Request Veto
                                                </Button>
                                            </div>
                                        )}
                                        <p className="text-xs text-[#c5c8ce]">
                                            {room.turnPhase === 'legislating_president'
                                                ? 'Tap 1 policy to DISCARD (pass the other 2 to Chancellor)'
                                                : 'Tap 1 policy to DISCARD (the remaining policy is enacted)'}
                                        </p>
                                        <div className="flex justify-center gap-3 flex-wrap">
                                            {room.hand.map((policy: PolicyType, idx: number) => (
                                                <button
                                                    key={`${policy}-${idx}`}
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => onAction((stage) => discardPolicy(room.roomId, policy, stage))}
                                                    className={`w-24 sm:w-28 h-36 rounded-xl border-2 transition-transform hover:-translate-y-0.5 active:translate-y-px flex flex-col items-center justify-center gap-2 font-display font-bold text-base shadow-lg ${
                                                        policy === 'Guardian'
                                                            ? 'bg-[#162234] border-[#5b9cf0] text-[#8bbcf8]'
                                                            : 'bg-[#2e1915] border-[#ff4a1f] text-[#ff8666]'
                                                    }`}
                                                >
                                                    {policy === 'Guardian' ? <Shield className="w-7 h-7" /> : <Skull className="w-7 h-7" />}
                                                    <span>{policy}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-sm text-[#a6a9b0] py-4">
                                        Waiting for {room.turnPhase === 'legislating_president' ? 'President' : 'Chancellor'} to legislate…
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Veto Requested */}
                        {room.turnPhase === 'veto_requested' && (
                            <div className="text-center space-y-4">
                                {isPresident ? (
                                    <>
                                        <p className="text-base font-semibold text-[#e8bc6a]">Chancellor requested a Veto</p>
                                        <p className="text-xs text-[#a6a9b0]">Discard both policies and advance the election tracker?</p>
                                        <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                                            <Button disabled={busy} onClick={() => onAction((stage) => respondToVeto(room.roomId, true, stage))}>
                                                Approve Veto
                                            </Button>
                                            <Button variant="secondary" disabled={busy} onClick={() => onAction((stage) => respondToVeto(room.roomId, false, stage))}>
                                                Reject
                                            </Button>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-sm text-[#a6a9b0] py-4">President is deciding on the Veto…</p>
                                )}
                            </div>
                        )}

                        {/* Powers */}
                        {room.turnPhase === 'pp_investigate' && (
                            isPresident ? (
                                <div className="space-y-3">
                                    <p className="text-xs text-[#c5c8ce] text-center">Select an agent to inspect their team loyalty privately.</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {players.map((p) => {
                                            if (p.uid === me.uid || !p.isAlive || p.investigated) return null;
                                            return (
                                                <Button
                                                    key={p.uid}
                                                    variant="secondary"
                                                    disabled={busy}
                                                    onClick={() => onAction((stage) => performInvestigate(room.roomId, p.uid, stage))}
                                                >
                                                    {p.displayName}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-[#a6a9b0] text-center py-4">President is investigating an agent…</p>
                            )
                        )}

                        {room.turnPhase === 'pp_investigate_result' && (
                            isPresident && room.lastInvestigated ? (
                                <div className="space-y-4 text-center max-w-xs mx-auto">
                                    <div
                                        className={`p-4 rounded-xl border ${
                                            room.lastInvestigated.team === 'Guardians'
                                                ? 'bg-[#162234] border-[#5b9cf0]'
                                                : 'bg-[#2e1915] border-[#ff4a1f]'
                                        }`}
                                    >
                                        <p className="font-mono-code text-[10px] uppercase text-[#c5c8ce]">Eyes-Only Loyalty</p>
                                        <p className="text-base font-bold text-white mt-1">{room.lastInvestigated.displayName}</p>
                                        <p className={`font-display font-bold text-2xl uppercase mt-1 ${
                                            room.lastInvestigated.team === 'Guardians' ? 'text-[#8bbcf8]' : 'text-[#ff8666]'
                                        }`}>
                                            {room.lastInvestigated.team === 'Guardians' ? 'Guardian' : 'Shadow'}
                                        </p>
                                    </div>
                                    <Button disabled={busy} onClick={() => onAction((stage) => endInvestigation(room.roomId, stage))} className="w-full">
                                        Continue
                                    </Button>
                                </div>
                            ) : (
                                <p className="text-sm text-[#a6a9b0] text-center py-4">President is reviewing the loyalty report…</p>
                            )
                        )}

                        {room.turnPhase === 'pp_execution' && (
                            isPresident ? (
                                <div className="space-y-3">
                                    <p className="text-xs text-[#ffb09c] text-center">Choose an agent to execute permanently.</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {players.map((p) => {
                                            if (p.uid === me.uid || !p.isAlive) return null;
                                            return (
                                                <Button
                                                    key={p.uid}
                                                    variant="danger"
                                                    disabled={busy}
                                                    onClick={() => handleExecution(p.uid, p.displayName)}
                                                >
                                                    {p.displayName}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-[#a6a9b0] text-center py-4">President is choosing a target for execution…</p>
                            )
                        )}

                        {room.turnPhase === 'pp_special_election' && (
                            isPresident ? (
                                <div className="space-y-3">
                                    <p className="text-xs text-[#c5c8ce] text-center">Select the next President (rotation resumes afterward).</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {players.map((p) => {
                                            if (p.uid === me.uid || !p.isAlive) return null;
                                            return (
                                                <Button
                                                    key={p.uid}
                                                    variant="secondary"
                                                    disabled={busy}
                                                    onClick={() => onAction((stage) => performSpecialElection(room.roomId, p.uid, stage))}
                                                >
                                                    {p.displayName}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-[#a6a9b0] text-center py-4">President is calling a Special Election…</p>
                            )
                        )}

                        {room.turnPhase === 'pp_peek' && (
                            isPresident ? (
                                <div className="space-y-4 text-center">
                                    <p className="text-xs text-[#c5c8ce]">Top 3 policies in the deck (Private):</p>
                                    <div className="flex justify-center gap-2.5">
                                        {room.peekCards.map((policy, idx) => (
                                            <div
                                                key={`${policy}-${idx}`}
                                                className={`w-20 sm:w-24 h-28 rounded-xl border-2 flex flex-col items-center justify-center gap-1.5 font-display font-bold text-xs ${
                                                    policy === 'Guardian'
                                                        ? 'bg-[#162234] border-[#5b9cf0] text-[#8bbcf8]'
                                                        : 'bg-[#2e1915] border-[#ff4a1f] text-[#ff8666]'
                                                }`}
                                            >
                                                {policy === 'Guardian' ? <Shield className="w-5 h-5" /> : <Skull className="w-5 h-5" />}
                                                <span>{policy}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <Button disabled={busy} onClick={() => onAction((stage) => endPeek(room.roomId, stage))} className="w-full max-w-xs">
                                        End Peek
                                    </Button>
                                </div>
                            ) : (
                                <p className="text-sm text-[#a6a9b0] text-center py-4">President is inspecting the top 3 policies…</p>
                            )
                        )}
                    </Card>

                    {/* Policy Tracks */}
                    <div className="grid grid-cols-1 gap-3">
                        <section className="st-card p-3.5 sm:p-4 border-[#385c8c]">
                            <div className="flex items-center justify-between mb-2.5">
                                <h3 className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8bbcf8]">
                                    Guardian Track
                                </h3>
                                <span className="font-mono-code text-xs text-[#8bbcf8]">{room.guardianPolicies} / 5</span>
                            </div>
                            <div className="grid grid-cols-5 gap-2">
                                {[1, 2, 3, 4, 5].map((i) => (
                                    <div
                                        key={i}
                                        className={`aspect-[3/4] rounded-lg border flex items-center justify-center ${
                                            i <= room.guardianPolicies
                                                ? 'bg-[#1d3961] border-[#5b9cf0] shadow-[0_0_16px_rgba(91,156,240,0.28)]'
                                                : 'bg-[#16171a] border-[#313844] border-dashed'
                                        }`}
                                    >
                                        {i <= room.guardianPolicies && <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-[#8bbcf8]" />}
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="st-card p-3.5 sm:p-4 border-[#943622]">
                            <div className="flex items-center justify-between mb-2.5">
                                <h3 className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#ff8666]">
                                    Shadow Track
                                </h3>
                                <span className="font-mono-code text-xs text-[#ff8666]">{room.shadowPolicies} / 6</span>
                            </div>
                            <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                                {[1, 2, 3, 4, 5, 6].map((i) => {
                                    const powerLabel = shadowPowerLabel(i, players.length);
                                    return (
                                        <div key={i} className="flex flex-col items-center gap-1">
                                            <div
                                                className={`w-full aspect-[3/4] rounded-lg border flex items-center justify-center ${
                                                    i <= room.shadowPolicies
                                                        ? 'bg-[#5c1e12] border-[#ff4a1f] shadow-[0_0_16px_rgba(255,74,31,0.3)]'
                                                        : 'bg-[#16171a] border-[#42302d] border-dashed'
                                                }`}
                                            >
                                                {i <= room.shadowPolicies && <Skull className="w-4 h-4 sm:w-5 sm:h-5 text-[#ff8666]" />}
                                            </div>
                                            <span className="text-[9px] text-[#9c9ea3] text-center leading-tight min-h-[20px]">
                                                {powerLabel || ''}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    </div>
                </div>

                {/* Sidebar: Operatives & Mission Log */}
                <div className="space-y-4">
                    <Card className="p-4">
                        <h3 className="font-mono-code text-[11px] font-semibold text-[#9c9ea3] uppercase tracking-wider mb-3">
                            Operatives ({players.filter((p) => p.isAlive).length} alive)
                        </h3>
                        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                            {players.map((p) => (
                                <div
                                    key={p.uid}
                                    className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border ${
                                        !p.isAlive
                                            ? 'bg-[#1a1718] border-[#3d2929] opacity-55'
                                            : p.uid === me.uid
                                                ? 'bg-[#25272b] border-[#ff4a1f]/50'
                                                : 'bg-[#1a1c1f] border-[#32353b]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span
                                            className={`w-2 h-2 rounded-full shrink-0 ${
                                                !p.isAlive ? 'bg-[#ff4a1f]' : p.online ? 'bg-[#72cf96]' : 'bg-[#e8bc6a]'
                                            }`}
                                        />
                                        <span className={`truncate text-xs font-semibold ${p.uid === me.uid ? 'text-[#e8bc6a]' : 'text-[#eff0f1]'}`}>
                                            {p.displayName}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {p.uid === room.currentPresidentUid && (
                                            <span className="font-mono-code text-[9px] font-bold bg-[#2c2416] text-[#e8bc6a] border border-[#6e5629] px-1.5 py-0.5 rounded">
                                                PRES
                                            </span>
                                        )}
                                        {p.uid === room.currentChancellorUid && (
                                            <span className="font-mono-code text-[9px] font-bold bg-[#162234] text-[#8bbcf8] border border-[#385c8c] px-1.5 py-0.5 rounded">
                                                CHAN
                                            </span>
                                        )}
                                        {!p.isAlive && (
                                            <span className="font-mono-code text-[9px] font-bold text-[#ff8666]">OUT</span>
                                        )}
                                        {room.investigations[p.uid] && (
                                            <span
                                                className={`font-mono-code text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                                    room.investigations[p.uid] === 'Guardians'
                                                        ? 'bg-[#162234] text-[#8bbcf8]'
                                                        : 'bg-[#2e1915] text-[#ff8666]'
                                                }`}
                                            >
                                                {room.investigations[p.uid] === 'Guardians' ? 'G' : 'S'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>

                    <ActionLog logs={logs} />
                </div>
            </div>
        </div>
    );
};
