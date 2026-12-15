import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Skull, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import type { GameLog, GameSnapshot, MeState, Player, PolicyType, Room, VoteChoice } from '../../types';
import { Card } from '../ui/Card';
import { IdentityCard } from './IdentityCard';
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
    pp_investigate: 'Presidential Power · Investigate',
    pp_investigate_result: 'Investigation Report',
    pp_execution: 'Presidential Power · Execution',
    pp_special_election: 'Presidential Power · Special Election',
    pp_peek: 'Presidential Power · Policy Peek',
    game_over: 'Operation Complete',
};

export const GameBoard: React.FC<GameBoardProps> = ({ room, me, players, logs, busy, onAction, onLeave }) => {
    const myRole = me.role || 'Guardian';
    const myTeam = me.team || 'Guardians';
    const isPresident = room.currentPresidentUid === me.uid;
    const isChancellor = room.currentChancellorUid === me.uid;
    const presidentPlayer = players.find((p) => p.uid === room.currentPresidentUid);
    const canProceedVote = isPresident || (Boolean(presidentPlayer?.isBot) && me.isHost);

    const [showTutorial, setShowTutorial] = useState(() => localStorage.getItem('st_showTutorial') !== 'false');
    const toggleTutorial = () => {
        const next = !showTutorial;
        setShowTutorial(next);
        localStorage.setItem('st_showTutorial', String(next));
    };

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
            const end = Date.now() + 2600;
            const frame = () => {
                const colors = room.winner === 'Guardians' ? ['#3b82f6', '#60a5fa'] : ['#ef4444', '#f87171'];
                confetti({ particleCount: 2, angle: 60, spread: 55, origin: { x: 0 }, colors });
                confetti({ particleCount: 2, angle: 120, spread: 55, origin: { x: 1 }, colors });
                if (Date.now() < end) requestAnimationFrame(frame);
            };
            frame();
        } else if (room.turnPhase === 'legislating_president') {
            confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 } });
        }
    }, [room.turnPhase, room.winner]);

    const handleExecution = (targetUid: string, targetName: string) => {
        if (window.confirm(`Execute ${targetName}? This cannot be undone.`)) {
            void onAction((stage) => performExecution(room.roomId, targetUid, stage));
        }
    };

    if (room.turnPhase === 'game_over') {
        return (
            <div className="w-full max-w-4xl mx-auto p-2 space-y-6">
                <Card className="bg-slate-900/90 border-yellow-500/50 text-center p-6 sm:p-8">
                    <h1 className="text-4xl sm:text-5xl font-black text-yellow-400 uppercase mb-2">
                        {room.winner} WIN!
                    </h1>
                    <p className="text-slate-300 mb-8">{room.winReason || 'The operation has concluded.'}</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
                        <div className="space-y-4">
                            <div>
                                <h3 className="text-lg font-bold text-white mb-3 border-b border-slate-700 pb-2">Mission Report</h3>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-blue-400">Guardian Policies:</span>
                                        <span className="font-bold text-white">{room.guardianPolicies} / 5</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-red-400">Shadow Policies:</span>
                                        <span className="font-bold text-white">{room.shadowPolicies} / 6</span>
                                    </div>
                                </div>
                            </div>
                            <ActionLog logs={logs} />
                        </div>

                        <div>
                            <h3 className="text-lg font-bold text-white mb-3 border-b border-slate-700 pb-2">Operative Identities</h3>
                            <div className="space-y-2">
                                {players.map((p) => (
                                    <div key={p.uid} className="flex items-center justify-between bg-slate-800/80 p-2.5 rounded-lg">
                                        <span className={`font-medium ${p.isAlive ? 'text-white' : 'text-slate-400 line-through'}`}>
                                            {p.displayName} {p.isBot && <span className="text-xs text-blue-400">(BOT)</span>}
                                        </span>
                                        {p.role && (
                                            <span
                                                className={`text-xs font-bold px-2.5 py-1 rounded ${
                                                    p.role === 'SecretThreat'
                                                        ? 'bg-red-900 text-red-100'
                                                        : p.team === 'Shadows'
                                                            ? 'bg-red-900/50 text-red-300'
                                                            : 'bg-blue-900/50 text-blue-300'
                                                }`}
                                            >
                                                {p.role === 'SecretThreat' ? 'SECRET THREAT' : p.role.toUpperCase()}
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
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
                </Card>
            </div>
        );
    }

    const hint = (() => {
        if (room.turnPhase === 'nominating' && isPresident) return 'Choose an eligible Chancellor candidate. Discuss face-to-face before locking in.';
        if (room.turnPhase === 'voting' && !isPresident && me.isAlive) return 'Vote JA if you trust this pair, or NEIN to reject. Votes stay secret until everyone casts.';
        if (room.turnPhase === 'legislating_president' && isPresident) return 'Discard 1 policy. The remaining 2 pass secretly to the Chancellor.';
        if (room.turnPhase === 'legislating_chancellor' && isChancellor) return 'Discard 1 policy. The remaining policy is enacted immediately.';
        if (room.turnPhase === 'pp_investigate' && isPresident) return 'Inspect one agent to privately learn their team (Guardian or Shadow).';
        if (room.turnPhase === 'pp_execution' && isPresident) return 'Eliminate an agent. Executing the Secret Threat wins the game for Guardians immediately.';
        return null;
    })();

    return (
        <div className="w-full max-w-6xl mx-auto space-y-5 pb-20">
            {me.role && (
                <>
                    <RoleModal
                        role={myRole}
                        team={myTeam}
                        teammates={intel.teammates}
                        secretThreatName={intel.secretThreatName}
                        onConfirm={() => {}}
                    />
                    <IdentityCard role={myRole} team={myTeam} />
                </>
            )}

            {!me.isAlive && (
                <div className="px-4 py-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-sm text-red-200 text-center">
                    Ghost Mode active — you were eliminated and can now view all roles silently.
                </div>
            )}

            {hint && (
                showTutorial ? (
                    <div className="bg-blue-900/40 border-l-4 border-blue-400 p-3.5 rounded relative">
                        <div className="flex items-center gap-2 pr-6">
                            <span className="text-lg">💡</span>
                            <p className="text-sm text-blue-100 font-medium">{hint}</p>
                        </div>
                        <button
                            onClick={toggleTutorial}
                            className="absolute top-2.5 right-2.5 text-blue-300 hover:text-white text-xs"
                            title="Hide Hints"
                        >
                            ✕
                        </button>
                    </div>
                ) : (
                    <div className="flex justify-center">
                        <Button variant="ghost" size="sm" onClick={toggleTutorial} className="text-xs text-slate-400 gap-1 h-7">
                            💡 Show Hints
                        </Button>
                    </div>
                )
            )}

            {/* Game Info Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="text-center p-2.5">
                    <div className="text-[11px] text-slate-400 uppercase">Election Tracker</div>
                    <div className="flex justify-center gap-1.5 mt-1.5">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className={`w-3.5 h-3.5 rounded-full ${i < room.electionTracker ? 'bg-red-500' : 'bg-slate-700'}`} />
                        ))}
                    </div>
                </Card>
                <Card className="text-center p-2.5">
                    <div className="text-[11px] text-slate-400 uppercase">Deck</div>
                    <div className="font-bold text-xl">{room.deckCount}</div>
                </Card>
                <Card className="text-center p-2.5">
                    <div className="text-[11px] text-slate-400 uppercase">Discard</div>
                    <div className="font-bold text-xl">{room.discardCount}</div>
                </Card>
                <Card className="text-center p-2.5">
                    <div className="text-[11px] text-slate-400 uppercase">Veto Power</div>
                    <div className={`font-bold text-sm mt-1 ${room.vetoPowerUnlocked ? 'text-green-400' : 'text-slate-500'}`}>
                        {room.vetoPowerUnlocked ? 'UNLOCKED' : 'LOCKED'}
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-5">
                    {/* Policy Tracks */}
                    <div className="space-y-4">
                        <div className="bg-slate-800/90 rounded-lg p-4 border-2 border-blue-900/60">
                            <h3 className="text-blue-400 font-bold mb-2 text-sm uppercase tracking-widest">
                                Guardian Policies ({room.guardianPolicies}/5)
                            </h3>
                            <div className="flex gap-2 justify-between">
                                {[1, 2, 3, 4, 5].map((i) => (
                                    <div
                                        key={i}
                                        className={`flex-1 aspect-[2/3] rounded border-2 flex items-center justify-center ${
                                            i <= room.guardianPolicies
                                                ? 'bg-blue-600 border-blue-400 shadow-[0_0_15px_rgba(37,99,235,0.5)]'
                                                : 'bg-slate-900/50 border-slate-700 border-dashed'
                                        }`}
                                    >
                                        {i <= room.guardianPolicies && <Shield className="w-7 h-7 text-white" />}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-slate-800/90 rounded-lg p-4 pb-8 border-2 border-red-900/60">
                            <h3 className="text-red-400 font-bold mb-2 text-sm uppercase tracking-widest">
                                Shadow Policies ({room.shadowPolicies}/6)
                            </h3>
                            <div className="flex gap-2 justify-between">
                                {[1, 2, 3, 4, 5, 6].map((i) => {
                                    const powerLabel = shadowPowerLabel(i, players.length);
                                    return (
                                        <div
                                            key={i}
                                            className={`flex-1 aspect-[2/3] rounded border-2 flex items-center justify-center relative ${
                                                i <= room.shadowPolicies
                                                    ? 'bg-red-700 border-red-500 shadow-[0_0_15px_rgba(220,38,38,0.5)]'
                                                    : 'bg-slate-900/50 border-slate-700 border-dashed'
                                            }`}
                                        >
                                            {i <= room.shadowPolicies && <Skull className="w-6 h-6 text-white" />}
                                            {powerLabel && (
                                                <div className="absolute -bottom-6 text-[10px] text-slate-400 text-center w-full leading-tight">
                                                    {powerLabel}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Action Area */}
                    <Card className="min-h-[210px] flex flex-col items-center justify-center p-5 sm:p-7 border-yellow-500/20">
                        <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 uppercase tracking-wider text-center">
                            {PHASE_TITLES[room.turnPhase]}
                        </h2>

                        {/* Nominating Phase */}
                        {room.turnPhase === 'nominating' && (
                            isPresident ? (
                                <div className="space-y-4 w-full max-w-md">
                                    <p className="text-center text-slate-400 text-sm">Select an eligible Chancellor candidate</p>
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
                                <p className="text-slate-400 animate-pulse text-center">
                                    Waiting for President {presidentPlayer?.displayName} to nominate a Chancellor...
                                </p>
                            )
                        )}

                        {/* Voting Phase */}
                        {room.turnPhase === 'voting' && (
                            <div className="space-y-5 text-center w-full">
                                <p className="text-lg">
                                    Vote for Chancellor:{' '}
                                    <span className="font-bold text-yellow-400">
                                        {players.find((p) => p.uid === room.currentChancellorCandidateUid)?.displayName}
                                    </span>
                                </p>

                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                                    {players.map((p) => {
                                        if (!p.isAlive || p.uid === room.currentPresidentUid) return null;
                                        const hasVoted = room.votedUids.includes(p.uid);
                                        return (
                                            <div
                                                key={p.uid}
                                                className={`flex flex-col items-center p-2 rounded ${
                                                    hasVoted
                                                        ? 'bg-green-900/30 border border-green-500/50'
                                                        : 'bg-slate-800/60 border border-slate-700'
                                                }`}
                                            >
                                                <span className="text-xs font-bold truncate w-full">{p.displayName}</span>
                                                <span className={`text-[10px] uppercase mt-1 ${hasVoted ? 'text-green-400' : 'text-slate-500'}`}>
                                                    {hasVoted ? 'Voted' : 'Waiting'}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>

                                {isPresident ? (
                                    <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700 text-sm text-slate-400">
                                        As President, you do not vote in this election. Waiting for agents...
                                    </div>
                                ) : !me.isAlive ? (
                                    <p className="text-sm text-slate-400">Eliminated agents cannot vote.</p>
                                ) : (
                                    <div className="flex gap-4 justify-center">
                                        {(['yes', 'no'] as VoteChoice[]).map((choice) => {
                                            const picked = room.myVote === choice;
                                            const locked = Boolean(room.myVote) || busy;
                                            return (
                                                <Button
                                                    key={choice}
                                                    disabled={locked}
                                                    onClick={() => onAction((stage) => voteOnGovernment(room.roomId, choice, stage))}
                                                    className={`w-36 transition-all ${
                                                        choice === 'yes'
                                                            ? picked
                                                                ? 'bg-blue-600 ring-4 ring-blue-400/60 scale-105'
                                                                : 'bg-blue-600 hover:bg-blue-700'
                                                            : picked
                                                                ? 'bg-red-600 ring-4 ring-red-400/60 scale-105'
                                                                : 'bg-red-600 hover:bg-red-700'
                                                    }`}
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
                                    <div className="pt-3 border-t border-slate-700/70">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={busy}
                                            className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                                            onClick={() => {
                                                if (window.confirm("Count missing votes as 'NEIN' and close voting?")) {
                                                    void onAction((stage) => forceEndVoting(room.roomId, stage));
                                                }
                                            }}
                                        >
                                            Force End Voting (Host)
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Voting Results Phase */}
                        {room.turnPhase === 'voting_results' && (
                            <div className="space-y-6 text-center w-full">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 justify-items-center">
                                    {players.map((p, index) => {
                                        if (!p.isAlive) return null;
                                        const isPres = p.uid === room.currentPresidentUid;
                                        const vote = room.votes[p.uid];
                                        return (
                                            <div key={p.uid} className="flex flex-col items-center gap-1.5">
                                                <div className="font-bold text-white text-xs truncate max-w-[90px]">{p.displayName}</div>
                                                <motion.div
                                                    initial={{ rotateY: 180, opacity: 0 }}
                                                    animate={{ rotateY: 0, opacity: 1 }}
                                                    transition={{ delay: index * 0.12, duration: 0.35 }}
                                                    className={`w-20 h-24 rounded-lg border-4 flex items-center justify-center font-black text-lg shadow-xl ${
                                                        isPres
                                                            ? 'bg-yellow-600/40 border-yellow-500 text-yellow-200'
                                                            : vote === 'yes'
                                                                ? 'bg-blue-600 border-blue-400 text-white'
                                                                : 'bg-red-600 border-red-400 text-white'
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
                                        className="px-10"
                                    >
                                        Proceed
                                    </Button>
                                ) : (
                                    <p className="text-slate-400 animate-pulse text-sm">
                                        Waiting for {presidentPlayer?.displayName} to proceed...
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Legislating Phase */}
                        {(room.turnPhase === 'legislating_president' || room.turnPhase === 'legislating_chancellor') && (
                            <div className="space-y-4 text-center">
                                {((room.turnPhase === 'legislating_president' && isPresident) ||
                                    (room.turnPhase === 'legislating_chancellor' && isChancellor)) ? (
                                    <>
                                        {room.turnPhase === 'legislating_chancellor' && room.vetoPowerUnlocked && (
                                            <div className="mb-3">
                                                <Button
                                                    variant="danger"
                                                    disabled={busy}
                                                    onClick={() => onAction((stage) => requestVeto(room.roomId, stage))}
                                                >
                                                    Request Veto
                                                </Button>
                                                <p className="text-xs text-slate-400 mt-1">Ask President to discard both policies.</p>
                                            </div>
                                        )}
                                        <p className="text-slate-300 text-sm">
                                            {room.turnPhase === 'legislating_president'
                                                ? 'Tap 1 policy to DISCARD (pass the remaining 2 to Chancellor)'
                                                : 'Tap 1 policy to DISCARD (the remaining policy will be ENACTED)'}
                                        </p>
                                        <div className="flex justify-center gap-3 flex-wrap">
                                            {room.hand.map((policy: PolicyType, idx: number) => (
                                                <button
                                                    key={`${policy}-${idx}`}
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => onAction((stage) => discardPolicy(room.roomId, policy, stage))}
                                                    className={`w-28 sm:w-32 h-44 rounded-xl border-4 transition-transform hover:scale-105 flex items-center justify-center font-bold text-lg shadow-2xl ${
                                                        policy === 'Guardian'
                                                            ? 'bg-blue-900 border-blue-500 text-blue-100'
                                                            : 'bg-red-900 border-red-500 text-red-100'
                                                    }`}
                                                >
                                                    {policy}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-slate-400 animate-pulse">
                                        Waiting for {room.turnPhase === 'legislating_president' ? 'President' : 'Chancellor'} to legislate...
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Veto Response */}
                        {room.turnPhase === 'veto_requested' && (
                            <div className="text-center space-y-4">
                                {isPresident ? (
                                    <>
                                        <p className="text-lg text-yellow-400">Chancellor requested a Veto!</p>
                                        <p className="text-slate-400 text-sm">Discard both policies and advance the election tracker?</p>
                                        <div className="flex gap-3 justify-center">
                                            <Button disabled={busy} onClick={() => onAction((stage) => respondToVeto(room.roomId, true, stage))}>
                                                Approve Veto
                                            </Button>
                                            <Button variant="danger" disabled={busy} onClick={() => onAction((stage) => respondToVeto(room.roomId, false, stage))}>
                                                Reject
                                            </Button>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-slate-400 animate-pulse">President is deciding on the Veto...</p>
                                )}
                            </div>
                        )}

                        {/* Presidential Power: Investigate */}
                        {room.turnPhase === 'pp_investigate' && (
                            isPresident ? (
                                <div className="space-y-4 w-full max-w-md">
                                    <p className="text-center text-slate-400 text-sm">Choose an agent to inspect their team affiliation.</p>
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
                                <p className="text-slate-400 animate-pulse">President is investigating an agent...</p>
                            )
                        )}

                        {/* Investigation Result */}
                        {room.turnPhase === 'pp_investigate_result' && (
                            isPresident && room.lastInvestigated ? (
                                <div className="space-y-5 text-center w-full max-w-sm">
                                    <div className="bg-slate-800 p-5 rounded-lg border border-slate-600">
                                        <p className="text-sm text-slate-400">Loyalty Report (Private)</p>
                                        <p className="text-lg font-bold text-white mt-1">{room.lastInvestigated.displayName}</p>
                                        <p className={`text-2xl font-black uppercase mt-2 ${
                                            room.lastInvestigated.team === 'Guardians' ? 'text-blue-400' : 'text-red-500'
                                        }`}>
                                            {room.lastInvestigated.team === 'Guardians' ? 'Guardian' : 'Shadow'}
                                        </p>
                                    </div>
                                    <Button
                                        disabled={busy}
                                        onClick={() => onAction((stage) => endInvestigation(room.roomId, stage))}
                                        className="w-full"
                                        size="lg"
                                    >
                                        Continue
                                    </Button>
                                </div>
                            ) : (
                                <p className="text-slate-400 animate-pulse">President is reviewing the investigation report...</p>
                            )
                        )}

                        {/* Presidential Power: Execution */}
                        {room.turnPhase === 'pp_execution' && (
                            isPresident ? (
                                <div className="space-y-4 w-full max-w-md">
                                    <p className="text-center text-slate-400 text-sm">Choose an agent to eliminate from the operation.</p>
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
                                <p className="text-slate-400 animate-pulse">President is choosing a target for execution...</p>
                            )
                        )}

                        {/* Presidential Power: Special Election */}
                        {room.turnPhase === 'pp_special_election' && (
                            isPresident ? (
                                <div className="space-y-4 w-full max-w-md">
                                    <p className="text-center text-slate-400 text-sm">Choose the next President (rotation resumes after their turn).</p>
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
                                <p className="text-slate-400 animate-pulse">President is selecting the next President...</p>
                            )
                        )}

                        {/* Presidential Power: Peek */}
                        {room.turnPhase === 'pp_peek' && (
                            isPresident ? (
                                <div className="space-y-4 text-center">
                                    <p className="text-slate-300 text-sm">Top 3 policies in the deck (Private):</p>
                                    <div className="flex justify-center gap-3">
                                        {room.peekCards.map((policy, idx) => (
                                            <div
                                                key={`${policy}-${idx}`}
                                                className={`w-24 h-36 rounded-lg border-2 flex items-center justify-center font-bold text-sm ${
                                                    policy === 'Guardian'
                                                        ? 'bg-blue-900 border-blue-500 text-blue-100'
                                                        : 'bg-red-900 border-red-500 text-red-100'
                                                }`}
                                            >
                                                {policy}
                                            </div>
                                        ))}
                                    </div>
                                    <Button
                                        disabled={busy}
                                        onClick={() => onAction((stage) => endPeek(room.roomId, stage))}
                                        className="w-full max-w-xs"
                                    >
                                        End Peek
                                    </Button>
                                </div>
                            ) : (
                                <p className="text-slate-400 animate-pulse">President is inspecting the top 3 policies...</p>
                            )
                        )}
                    </Card>
                </div>

                {/* Sidebar: Players & Logs */}
                <div className="space-y-5">
                    <Card className="p-4">
                        <h3 className="text-slate-400 uppercase text-xs font-bold mb-3">Operatives</h3>
                        <div className="space-y-2">
                            {players.map((p) => (
                                <div
                                    key={p.uid}
                                    className={`flex items-center justify-between gap-2 p-2 rounded ${
                                        !p.isAlive ? 'bg-red-900/20 opacity-50' : p.online ? 'bg-slate-800/90' : 'bg-slate-800/50 opacity-75'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className={`w-2 h-2 rounded-full shrink-0 ${!p.isAlive ? 'bg-red-500' : p.online ? 'bg-green-500' : 'bg-amber-400'}`} />
                                        <span className={`truncate text-sm ${p.uid === me.uid ? 'text-yellow-400 font-bold' : 'text-white'}`}>
                                            {p.displayName} {p.uid === me.uid && '(You)'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {p.uid === room.currentPresidentUid && (
                                            <span className="text-[10px] font-bold bg-yellow-600/30 text-yellow-300 border border-yellow-600/50 px-1.5 py-0.5 rounded">
                                                PRES
                                            </span>
                                        )}
                                        {p.uid === room.currentChancellorUid && (
                                            <span className="text-[10px] font-bold bg-blue-600/30 text-blue-300 border border-blue-500/50 px-1.5 py-0.5 rounded">
                                                CHAN
                                            </span>
                                        )}
                                        {!p.isAlive && (
                                            <span className="text-[10px] font-bold text-red-400">DEAD</span>
                                        )}
                                        {room.investigations[p.uid] && (
                                            <span
                                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                                    room.investigations[p.uid] === 'Guardians'
                                                        ? 'bg-blue-900/60 text-blue-300'
                                                        : 'bg-red-900/60 text-red-300'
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
