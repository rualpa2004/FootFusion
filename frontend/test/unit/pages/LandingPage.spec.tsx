import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingPage } from '../../../src/pages/LandingPage';
import type { PublicStats } from '../../../src/services/public.service';
import { PUBLIC_STATS } from '../../helpers/public-fixtures';
import { renderWithRouter } from '../../helpers/render-with-router';

//Explained in CreateLeaguePage.spec.tsx
vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));

const NO_DATA: PublicStats = {
    ...PUBLIC_STATS,
    formPlayers: {matchdays: [], players: []},
    teamOfTheMatchday: null,
    nextMatchday: null,
    leaders: {goals: [], assists: []},
    records: {bestTeamMatchday: null, bestPlayerMatchday: null, bestCaptainMatchday: null, mostPicked: null}
};

async function renderPage(stats: PublicStats | null = PUBLIC_STATS, signedIn = false) {
    const loader = vi.fn(() => ({signedIn, stats}));
    const {router} = renderWithRouter({path: '/', element: <LandingPage/>, loader});
    await screen.findByRole('heading', {level: 1});
    return {router, loader};
}

describe('LandingPage', () => {
    beforeEach(() => {
        // jsdom does not implement it and <ScrollRestoration/> calls it
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

    it('invites a visitor to sign up or log in', async () => {
        // Expected: the links of the header, the hero and the final band, and none to the home.
        await renderPage();

        const access = within(screen.getByRole('navigation', {name: 'Acceso'}));
        expect(access.getByRole('link', {name: 'Iniciar sesión'})).toHaveAttribute('href', '/login');
        expect(access.getByRole('link', {name: 'Crear cuenta'})).toHaveAttribute('href', '/register');
        expect(screen.getAllByRole('link', {name: 'Crear cuenta gratis'})).toHaveLength(2);
        expect(screen.queryByRole('link', {name: 'Ir a mi inicio'})).not.toBeInTheDocument();
    });

    it('takes a user with a session to the home instead', async () => {
        // Expected: only links to /home, nothing about signing up.
        await renderPage(PUBLIC_STATS, true);

        for (const link of screen.getAllByRole('link', {name: 'Ir a mi inicio'})) {
            expect(link).toHaveAttribute('href', '/home');
        }
        expect(screen.queryByRole('link', {name: /Crear cuenta|Iniciar sesión|Ya tengo cuenta/})).not.toBeInTheDocument();
    });

    it('shows the figures of the app', async () => {
        // Expected: the 4 counters, with the singular when there is only one.
        await renderPage();

        const figures = within(screen.getByRole('list', {name: 'FootFusion en cifras'})).getAllByRole('listitem');
        expect(figures.map((item) => item.textContent)).toEqual([
            '1200mánagers registrados',
            '1liga creada',
            '6competiciones cubiertas',
            '1940partidos analizados esta temporada'
        ]);
    });

    it('shows the players in form, the best eleven and the leaders', async () => {
        // Expected: total and points per matchday, the 11 players of the 4-3-3 and the top scorer.
        await renderPage();

        const form = within(screen.getByRole('region', {name: 'Los más en forma'}));
        expect(form.getByText('32')).toBeInTheDocument();
        expect(form.getByText('Real Madrid · La Liga')).toBeInTheDocument();
        expect(form.getByRole('img', {name: 'Puntos por jornada: J14: 12 · J15: 0 · J16: 20'})).toBeInTheDocument();

        const eleven = within(screen.getByRole('region', {name: 'Once ideal de la jornada 16'}));
        expect(eleven.getAllByText(/^Player \d+$/)).toHaveLength(11);
        expect(eleven.getByText('Los 11 que más puntuaron en un 4-3-3 · 110 pts')).toBeInTheDocument();

        expect(within(screen.getByRole('list', {name: 'Goleadores'})).getByRole('listitem')).toHaveTextContent('Mbappé18');
        expect(within(screen.getByRole('list', {name: 'Asistentes'})).getByRole('listitem')).toHaveTextContent('Yamal9');
    });

    it('shows the next matchday with the link to its matches', async () => {
        // Expected: number, matches, days and the link to /proxima-jornada.
        await renderPage();

        const next = within(screen.getByRole('region', {name: 'Próxima jornada'}));
        expect(next.getByRole('heading', {name: 'Jornada 17'})).toBeInTheDocument();
        expect(next.getByText('3 partidos en 2 competiciones, del viernes 19 al sábado 20 de diciembre.')).toBeInTheDocument();
        expect(next.getByRole('link', {name: 'Ver la próxima jornada'})).toHaveAttribute('href', '/proxima-jornada');
    });

    it('shows the records', async () => {
        // Expected: the 4 records with their player and matchday.
        await renderPage();

        const records = within(screen.getByRole('region', {name: 'Récords de FootFusion'})).getAllByRole('listitem');
        expect(records.map((item) => item.textContent)).toEqual([
            '96 ptsMejor jornada de un equipo',
            '24 ptsMejor jornada de un jugador (Mbappé, J9)',
            '36 ptsMejor capitán de una jornada (Mbappé, J9, con el ×1,5)',
            '75 %de las ligas tuvieron a Yamal de titular en su última jornada, el jugador más alineado'
        ]);
    });

    it('filters by competition through the URL', async () => {
        // Expected: "Todas" selected; choosing one changes ?competicion= and loads the data again.
        const {router, loader} = await renderPage();
        const filter = within(screen.getByRole('navigation', {name: 'Ver datos de'}));
        expect(filter.getByRole('link', {name: 'Todas'})).toHaveAttribute('aria-current', 'true');

        await userEvent.click(filter.getByRole('link', {name: 'Premier League'}));

        await waitFor(() => expect(router.state.location.search).toBe('?competicion=2'));
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('explains what is missing before the first matchday', async () => {
        // Expected: a note in each section and no records.
        await renderPage(NO_DATA);

        expect(screen.getAllByText('Todavía no hay jornadas terminadas.')).toHaveLength(2);
        expect(screen.getByText('Todavía no se ha jugado ningún partido.')).toBeInTheDocument();
        expect(screen.getByText('No quedan jornadas por jugar esta temporada.')).toBeInTheDocument();
        expect(screen.queryByRole('region', {name: 'Récords de FootFusion'})).not.toBeInTheDocument();
    });

    it('still presents the app when the stats fail', async () => {
        // Expected: the hero and "Cómo funciona", without figures or filter.
        await renderPage(null);

        expect(screen.getByRole('region', {name: 'Cómo funciona'})).toBeInTheDocument();
        expect(screen.queryByRole('list', {name: 'FootFusion en cifras'})).not.toBeInTheDocument();
        expect(screen.queryByRole('navigation', {name: 'Ver datos de'})).not.toBeInTheDocument();
    });
});
