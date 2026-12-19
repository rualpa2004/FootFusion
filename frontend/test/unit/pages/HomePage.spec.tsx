import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HomePage } from '../../../src/pages/HomePage';
import type { HomeLeague } from '../../../src/router/loaders/home';
import { renderWithRouter } from '../../helpers/render-with-router';
import { MATCHDAY_11, MATCHDAY_12, MATCHDAY_13 } from '../../helpers/team-fixtures';

//Explained in CreateLeaguePage.spec.tsx
vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));
vi.mock('../../../src/hooks/useAuth', () => ({useAuth: () => ({profile: {id: 1, name: 'Manager 1'}})}));

const LOADED_AT = '2026-12-16T19:42:00.000Z';     //20:42 in Madrid

/** A league of the user with matchday 11 closed (40 points, 4,1 M€) and matchday 13 next with the lineup complete. */
function homeLeague(overrides: Partial<HomeLeague> = {}): HomeLeague {
    return {
        id: 5,
        name: 'Liga de la Facultad',
        teamId: 21,
        teamName: 'Los Galácticos',
        competitionNames: ['La Liga', 'Premier League'],
        membersCount: 5,
        budget: 3_400_000,
        position: 2,
        totalPoints: 120,
        livePoints: 0,
        current: {matchday: MATCHDAY_11, final: true, points: 40, complete: true, reward: 4_100_000},
        next: MATCHDAY_13,
        nextStarters: 11,
        ...overrides
    };
}

function renderPage(leagues: HomeLeague[], live = false) {
    renderWithRouter({path: '/home-page', element: <HomePage/>, loader: () => ({leagues, live, loadedAt: LOADED_AT})});
}

describe('HomePage', () => {
    it('offers to create or join a league to a user without leagues', async () => {
        // Expected: the empty state with the links to create a league and to open the join dialog.
        renderPage([]);

        expect(await screen.findByRole('heading', {name: 'Todavía no juegas ninguna liga'})).toBeInTheDocument();
        expect(screen.getByRole('link', {name: /Crear liga/})).toHaveAttribute('href', '/leagues/new');
        expect(screen.getByRole('link', {name: /Unirse con código/})).toHaveAttribute('href', '/leagues?unirse=1');
    });

    it('summarizes a league with its position, points, last matchday and next lock', async () => {
        // Expected: 2.º of 5, 120 points, 40 in J11 with the reward, the lock of J13 (Tuesday 25/11 at 18:45) and the
        // links to the ranking and to the points of J11.
        renderPage([homeLeague()]);

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(card).toHaveTextContent('J11 FINAL');
        expect(card).toHaveTextContent('2.ºde 5 equipos');
        expect(card).toHaveTextContent('Puntos totales120');
        expect(card).toHaveTextContent('Jornada 1140+4,1 M€');
        expect(card).toHaveTextContent('Jornada 13 · cierre de alineaciones');
        expect(within(card).getByRole('link', {name: /Ver clasificación/})).toHaveAttribute('href', '/leagues/5');
        expect(within(card).getByRole('link', {name: /Ver puntos de la J11/})).toHaveAttribute('href', '/leagues/5/team?jornada=11');
    });

    it('links the points of the last matchday to the ranking of that matchday', async () => {
        // Expected: the "Jornada 11" box is a link to /leagues/5?jornada=11.
        renderPage([homeLeague()]);

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(within(card).getByRole('link', {name: /Ver la clasificación de la jornada/})).toHaveAttribute('href', '/leagues/5?jornada=11');
    });

    it('shows the live points of a matchday being played', async () => {
        // Expected: J12 live, 135 total points (120 + 15 live) and the update time.
        renderPage([homeLeague({livePoints: 15, current: {matchday: MATCHDAY_12, final: false, points: 15, complete: true, reward: null}})], true);

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(card).toHaveTextContent('J12 EN DIRECTO');
        expect(card).toHaveTextContent('Puntos totales135120 +15 en directo');
        expect(card).toHaveTextContent('provisionales');
        expect(screen.getByText('Actualizado a las 20:42')).toBeInTheDocument();
    });

    it('warns about an incomplete lineup for the next matchday', async () => {
        // Expected: "alineación incompleta (9 de 11)" and a link to complete it.
        renderPage([homeLeague({nextStarters: 9})]);

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(card).toHaveTextContent('alineación incompleta (9 de 11)');
        expect(within(card).getByRole('link', {name: /Completar alineación/})).toHaveAttribute('href', '/leagues/5/team');
    });

    it('shows a league that has not started yet', async () => {
        // Expected: "EMPIEZA EN LA J13", no position and the budget instead of the matchday points.
        renderPage([homeLeague({position: null, totalPoints: 0, current: null})]);

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(card).toHaveTextContent('EMPIEZA EN LA J13');
        expect(card).toHaveTextContent('Posición—sin jornadas jugadas');
        expect(card).toHaveTextContent('Presupuesto3,4 M€');
        expect(within(card).getByRole('link', {name: /Preparar alineación/})).toBeInTheDocument();
    });
});
