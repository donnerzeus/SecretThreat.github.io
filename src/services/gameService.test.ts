import { describe, it, expect } from 'vitest';
import { canNominate, roleCountsFor, shadowPowerLabel, validCode } from './gameService';

describe('Secret Threat rules', () => {
    it('validates 4–6 char unambiguous operation codes', () => {
        expect(validCode('K7M4KP')).toBe(true);
        expect(validCode('a2b3')).toBe(true);
        expect(validCode('ABC')).toBe(false);
        expect(validCode('ABCDEFG')).toBe(false);
        expect(validCode('O01IAB')).toBe(false);
    });

    it('computes exact balanced role counts for 5–10 players', () => {
        for (let n = 5; n <= 10; n += 1) {
            const { guardians, shadows, secretThreat } = roleCountsFor(n);
            expect(guardians + shadows + secretThreat).toBe(n);
            expect(secretThreat).toBe(1);
            expect(guardians).toBeGreaterThan(shadows + secretThreat);
        }
        expect(roleCountsFor(5)).toEqual({ guardians: 3, shadows: 1, secretThreat: 1 });
        expect(roleCountsFor(7)).toEqual({ guardians: 4, shadows: 2, secretThreat: 1 });
        expect(roleCountsFor(10)).toEqual({ guardians: 6, shadows: 3, secretThreat: 1 });
    });

    it('matches presidential power schedule by player count', () => {
        expect(shadowPowerLabel(1, 5)).toBeNull();
        expect(shadowPowerLabel(1, 9)).toBe('Investigate');
        expect(shadowPowerLabel(2, 5)).toBe('Investigate');
        expect(shadowPowerLabel(3, 5)).toBe('Peek');
        expect(shadowPowerLabel(3, 7)).toBe('Special Elec.');
        expect(shadowPowerLabel(4, 5)).toBe('Execution');
        expect(shadowPowerLabel(5, 5)).toBe('Exec + Veto');
        expect(shadowPowerLabel(6, 5)).toBeNull();
    });

    it('checks Chancellor nomination eligibility from server-provided list', () => {
        expect(canNominate({ eligibleChancellors: ['u2', 'u3'] }, 'u2')).toBe(true);
        expect(canNominate({ eligibleChancellors: ['u2', 'u3'] }, 'u1')).toBe(false);
    });
});
