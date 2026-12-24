import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from '../../../../src/components/public/Countdown';
import { CLOCK_TICK_MS } from '../../../../src/hooks/useNow';

const DAY = 24 * 60 * 60 * 1000;
const LOCKS_AT = '2025-12-19T20:00:00.000Z';     //21:00 in Madrid
const OFFSET = 365 * DAY;

describe('Countdown', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        // With the clock of the game 365 days back it is 2025-12-17 18:58 UTC
        vi.setSystemTime('2026-12-17T18:58:00.000Z');
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('counts with the clock of the game, not with the real one', () => {
        // Expected: 2 days, 1 hour and 2 minutes, although the real date is a year later.
        render(<Countdown locksAt={LOCKS_AT} clockOffsetMs={OFFSET}/>);

        expect(screen.getByRole('timer', {name: 'Quedan 2 días, 1 hora y 2 minutos'})).toBeInTheDocument();
        expect(screen.getByText('viernes 19/12 a las 21:00')).toBeInTheDocument();
    });

    it('is updated every minute', () => {
        // Expected: one minute less after one minute.
        render(<Countdown locksAt={LOCKS_AT} clockOffsetMs={OFFSET}/>);

        act(() => vi.advanceTimersByTime(CLOCK_TICK_MS));

        expect(screen.getByRole('timer', {name: 'Quedan 2 días, 1 hora y 1 minuto'})).toBeInTheDocument();
    });

    it('shows only the date when the clock of the game is unknown', () => {
        // Expected: the lock date in future tense and no countdown.
        render(<Countdown locksAt={LOCKS_AT}/>);

        expect(screen.getByText(/Las alineaciones se cierran el/)).toBeInTheDocument();
        expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    });

    it('says that the lineups are locked once the time has passed', () => {
        // Expected: the text in the past and no countdown.
        vi.setSystemTime('2026-12-19T20:00:00.000Z');

        render(<Countdown locksAt={LOCKS_AT} clockOffsetMs={OFFSET}/>);

        expect(screen.getByText(/Las alineaciones se cerraron el/)).toBeInTheDocument();
        expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    });
});
