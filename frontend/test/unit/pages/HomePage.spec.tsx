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
        // Expected: "incompleta (9 de 11)" in the card and the notice of a single lineup, both with the link to it.
        renderPage([homeLeague({nextStarters: 9})]);

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(card).toHaveTextContent('Jornada 13 · incompleta (9 de 11)');
        expect(within(card).getByRole('link', {name: /Completar alineación/})).toHaveAttribute('href', '/leagues/5/team');
        const notice = screen.getByRole('region', {name: 'Alineaciones pendientes'});
        expect(notice).toHaveTextContent('Te falta 1 alineación por completar');
        expect(notice).toHaveTextContent('La de Liga de la Facultad cierra el martes 25/11 a las 18:45.');
        expect(within(notice).getByRole('link', {name: /Completar alineación/})).toHaveAttribute('href', '/leagues/5/team');
    });

    it('names only the first lineup to lock when several are incomplete', async () => {
        // Expected: 2 incomplete lineups (the third league is complete) and the link to the first one.
        renderPage([
            homeLeague({id: 6, name: 'Amigos del barrio', nextStarters: 10}),
            homeLeague({nextStarters: 9}),
            homeLeague({id: 7, name: 'Euro Masters'})
        ]);

        const notice = await screen.findByRole('region', {name: 'Alineaciones pendientes'});
        expect(notice).toHaveTextContent('Te faltan 2 alineaciones por completar');
        expect(notice).toHaveTextContent('La primera en cerrar es la de Amigos del barrio, el martes 25/11 a las 18:45.');
        expect(notice).not.toHaveTextContent('Liga de la Facultad');
        expect(within(notice).getByRole('link', {name: /Completar la primera/})).toHaveAttribute('href', '/leagues/6/team');
        expect(screen.getByText('Así va tu jornada')).toBeInTheDocument();
    });

    it('says that everything is ready when every lineup is complete', async () => {
        // Expected: the subtitle, no notice and no links to create or join a league (they are in the leagues page).
        renderPage([homeLeague()]);

        expect(await screen.findByText('Todo listo para tus próximas jornadas')).toBeInTheDocument();
        expect(screen.queryByRole('region', {name: 'Alineaciones pendientes'})).not.toBeInTheDocument();
        expect(screen.queryByRole('link', {name: /Crear liga/})).not.toBeInTheDocument();
        expect(screen.queryByRole('link', {name: /Unirse con código/})).not.toBeInTheDocument();
    });

    it('does not say that everything is ready when a league has no next matchday', async () => {
        // Expected: the general subtitle and no notice.
        renderPage([homeLeague(), homeLeague({id: 6, name: 'Euro Masters', next: null, nextStarters: null})]);

        expect(await screen.findByText('Así va tu jornada')).toBeInTheDocument();
        expect(screen.queryByRole('region', {name: 'Alineaciones pendientes'})).not.toBeInTheDocument();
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
