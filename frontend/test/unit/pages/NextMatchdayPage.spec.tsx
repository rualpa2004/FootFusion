import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextMatchdayPage } from '../../../src/pages/NextMatchdayPage';
import type { NextMatchday } from '../../../src/services/public.service';
import { fixture, PUBLIC_STATS } from '../../helpers/public-fixtures';
import { renderWithRouter } from '../../helpers/render-with-router';

//Explained in CreateLeaguePage.spec.tsx
vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));

async function renderPage(nextMatchday: NextMatchday | null = PUBLIC_STATS.nextMatchday, signedIn = false) {
    const {competitions, clockOffsetMs} = PUBLIC_STATS;
    renderWithRouter({
        path: '/proxima-jornada',
        element: <NextMatchdayPage/>,
        loader: () => ({signedIn, competitions, nextMatchday, clockOffsetMs})
    });
    await screen.findByRole('heading', {level: 1});
}

describe('NextMatchdayPage', () => {
    beforeEach(() => {
        // jsdom does not implement it and <ScrollRestoration/> calls it
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

    it('lists the matches by day in Spanish time', async () => {
        // Expected: 2 matches on Friday and 1 on Saturday, with the time, the teams and the official round.
        await renderPage();

        expect(screen.getByRole('heading', {name: 'Jornada 17'})).toBeInTheDocument();
        const friday = within(screen.getByRole('region', {name: 'viernes 19 de diciembre'})).getAllByRole('listitem');
        expect(friday).toHaveLength(2);
        expect(friday[0]).toHaveTextContent('21:00');
        expect(friday[0]).toHaveTextContent('Valencia');
        expect(friday[0]).toHaveTextContent('Mallorca');
        expect(friday[0]).toHaveTextContent('La Liga · J17');
        expect(within(screen.getByRole('region', {name: 'sábado 20 de diciembre'})).getAllByRole('listitem')).toHaveLength(1);
    });

    it('marks only the match that locks the lineups', async () => {
        // Expected: the mark once, in the first match.
        await renderPage();

        expect(screen.getByText('Cierra las alineaciones').closest('li')).toHaveTextContent('Valencia');
    });

    it('filters by competition without losing the mark of the first match', async () => {
        // Expected: only the Premier League match, not marked because it is not the first of the matchday.
        await renderPage();

        await userEvent.click(screen.getByRole('button', {name: 'Premier League: 1 partido'}));

        expect(screen.getByText('Arsenal')).toBeInTheDocument();
        expect(screen.queryByText('Valencia')).not.toBeInTheDocument();
        expect(screen.queryByText('Cierra las alineaciones')).not.toBeInTheDocument();
    });

    it('disables the competitions without matches', async () => {
        // Expected: Champions League with 0 and disabled.
        await renderPage();

        expect(screen.getByRole('button', {name: 'Champions League: 0 partidos'})).toBeDisabled();
    });

    it('shows a match whose teams are not known yet', async () => {
        // Expected: "Por determinar" for both teams and the knockout round in Spanish.
        const undecided = fixture('2026-05-30T19:00:00.000Z', '', '', {home: null, away: null, round: 'Final'});

        await renderPage({number: 40, locksAt: undecided.date, endsAt: undecided.date, matches: [undecided]});

        expect(screen.getAllByText('Por determinar')).toHaveLength(2);
        expect(screen.getByText(/La Liga · Final/)).toBeInTheDocument();
    });

    it('says that the season is over when there is no next matchday', async () => {
        // Expected: the message and no filter.
        await renderPage(null);

        expect(screen.getByText('No quedan jornadas por jugar esta temporada.')).toBeInTheDocument();
        expect(screen.queryByRole('group', {name: 'Competición'})).not.toBeInTheDocument();
    });

    it('takes a user with a session to the lineup', async () => {
        // Expected: /lineup with a session.
        await renderPage(undefined, true);

        expect(screen.getByRole('link', {name: 'Preparar mi alineación'})).toHaveAttribute('href', '/lineup');
        expect(screen.queryByRole('link', {name: 'Crear cuenta gratis'})).not.toBeInTheDocument();
    });
});
