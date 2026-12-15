import { useEffect, useRef } from 'react';
import type { GameLog, Room } from '../types';

const SOUND_KEY = 'st_sound';

export function isSoundEnabled(): boolean {
    try {
        return localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
        return true;
    }
}

export function setSoundEnabled(enabled: boolean): void {
    try {
        localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
    } catch {
        // ignore storage errors
    }
}

const soundUrl = (file: string) => `${import.meta.env.BASE_URL}sounds/${file}`;

export const useGameSounds = (room: Room | null, logs: GameLog[], muted: boolean) => {
    const lastLogIdRef = useRef<string | null>(null);
    const bgmRef = useRef<HTMLAudioElement | null>(null);

    const status = room?.status;
    const turnPhase = room?.turnPhase;
    const winner = room?.winner;
    const shadowPolicies = room?.shadowPolicies ?? 0;
    const guardianPolicies = room?.guardianPolicies ?? 0;

    useEffect(() => {
        const stopBGM = () => {
            if (bgmRef.current) {
                bgmRef.current.pause();
                bgmRef.current = null;
            }
        };

        if (!status || muted) {
            stopBGM();
            return stopBGM;
        }

        const startTrack = (file: string, volume: number) => {
            if (bgmRef.current) {
                if (bgmRef.current.src.endsWith(`/sounds/${file}`)) return;
                bgmRef.current.pause();
            }
            const audio = new Audio(soundUrl(file));
            audio.loop = file === 'heartbeat.mp3' || file === 'endgame.mp3';
            audio.volume = volume;
            audio.play().catch(() => {});
            bgmRef.current = audio;
        };

        if (turnPhase === 'voting') {
            startTrack('heartbeat.mp3', 0.32);
        } else if (turnPhase === 'game_over') {
            startTrack(winner === 'Guardians' ? 'win.mp3' : 'loss.mp3', 0.45);
        } else if (status === 'in-progress' && (shadowPolicies >= 4 || guardianPolicies >= 4)) {
            startTrack('endgame.mp3', 0.22);
        } else {
            stopBGM();
        }
        return stopBGM;
    }, [status, turnPhase, winner, shadowPolicies, guardianPolicies, muted]);

    useEffect(() => {
        if (!logs.length) return;
        const latest = logs[logs.length - 1];
        if (lastLogIdRef.current === null) {
            lastLogIdRef.current = latest.id;
            return;
        }
        if (lastLogIdRef.current === latest.id) return;
        lastLogIdRef.current = latest.id;

        if (muted) return;
        const lower = latest.message.toLowerCase();
        const file = lower.includes('executed')
            ? 'gunshot.mp3'
            : lower.includes('operation initialized')
                ? 'start.mp3'
                : latest.type === 'success'
                    ? 'success.mp3'
                    : 'notification.mp3';
        const volume = file === 'notification.mp3' ? 0.25 : 0.5;
        const audio = new Audio(soundUrl(file));
        audio.volume = volume;
        audio.play().catch(() => {});
    }, [logs, muted]);
};
