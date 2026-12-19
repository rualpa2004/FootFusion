import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ActionFunction } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LeagueDetailPage } from '../../../src/pages/LeagueDetailPage';
import type { LeagueDetail } from '../../../src/services/league.service';
import type { MatchdayScores } from '../../../src/services/matchday.service';
import { LEAGUE_DETAIL, member } from '../../helpers/league-fixtures';
import { FINAL_SCORES, LIVE_SCORES, starter, teamScore } from '../../helpers/matchday-fixtures';
import { renderWithRouter } from '../../helpers/render-with-router';
import { MATCHDAY_11, MATCHDAY_12 } from '../../helpers/team-fixtures';

//Explained in CreateLeaguePage.spec.tsx
vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));

// The logged-in user is the one with id 1 (second in LEAGUE_DETAIL.members).
vi.mock('../../../src/hooks/useAuth', () => ({useAuth: () => ({profile: {id: 1, name: 'Manager 1'}})}));
vi.mock('../../../src/hooks/useManagerSummary', () => ({useManagerSummary: () => ({leaguesCount: 1})}));

const LOADED_AT = '2026-12-16T19:42:00.000Z';     //20:42 in Madrid

/** Data of a league without matchdays yet: only the season total. */
function noMatchdays(league: LeagueDetail) {
    return {league, matchdays: [], scores: null, selected: null, loadedAt: LOADED_AT};
}

/** Data of a league with matchday 11 closed and matchday 12 being played; selected is the matchday of the URL. */
function withMatchdays(selected: MatchdayScores | null, league: LeagueDetail = LEAGUE_DETAIL) {
    return {league, matchdays: [MATCHDAY_12, MATCHDAY_11], scores: selected ?? LIVE_SCORES, selected, loadedAt: LOADED_AT};
}

function renderPage(league: LeagueDetail = LEAGUE_DETAIL, action: ActionFunction = vi.fn(async () => ({renamed: true}))) {
    renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => noMatchdays(league), action});
    return {action};
}

async function standingsRows() {
    return within(await screen.findByRole('table')).getAllByRole('row').slice(1).map((row) => row.textContent);
}

describe('LeagueDetailPage', () => {
    it('shows the ranking with the current user marked', async () => {
        // Expected: 3 rows in backend order and the user's own row with "(Tú)" and aria-current.
        renderPage();

        const rows = within(await screen.findByRole('table')).getAllByRole('row').slice(1);
        expect(rows.map((row) => row.textContent)).toEqual([
            '#1Manager 2Equipo 230 pts',
            '#2Manager 1 (Tú)Equipo 120 pts',
            '#3Manager 3Equipo 310 pts'
        ]);
        expect(rows[1]).toHaveAttribute('aria-current', 'true');
    });

    it('links every member to his team and the user to his own lineup', async () => {
        // Expected: the user (id 1) goes to /leagues/5/team and the others to /leagues/5/teams/:teamId.
        renderPage();

        const links = within(await screen.findByRole('table')).getAllByRole('link');
        expect(links.map((link) => link.getAttribute('href'))).toEqual(['/leagues/5/teams/102', '/leagues/5/team', '/leagues/5/teams/103']);
    });

    it('shows the podium only when there are points', async () => {
        // Expected: podium with points; no podium in a league where everybody has 0 points.
        const {unmount} = renderWithRouter({
            path: '/leagues/5',
            element: <LeagueDetailPage/>,
            loader: () => noMatchdays(LEAGUE_DETAIL)
        });
        expect(await screen.findByRole('list', {name: 'Podio'})).toBeInTheDocument();
        unmount();

        renderPage({...LEAGUE_DETAIL, members: [member(1, 0), member(2, 0), member(3, 0)]});
        await screen.findByRole('table');
        expect(screen.queryByRole('list', {name: 'Podio'})).not.toBeInTheDocument();
    });

    it('offers only the season total while no matchday has been played', async () => {
        // Expected: only the "Temporada" tab (current), no other matchdays and the "Aún no se ha disputado" notice.
        renderPage();

        const views = await screen.findByRole('navigation', {name: 'Vista de la clasificación'});
        expect(within(views).getAllByRole('link').map((link) => link.textContent)).toEqual(['Temporada']);
        expect(within(views).getByRole('link', {name: 'Temporada'})).toHaveAttribute('aria-current', 'page');
        expect(screen.queryByRole('combobox', {name: 'Otras jornadas'})).not.toBeInTheDocument();
        expect(screen.getByText('Aún no se ha disputado ninguna jornada.')).toBeInTheDocument();
    });

    it('adds the live points to the season total and reorders the ranking', async () => {
        // Expected: user 1 first with 20 + 15 = 35 points, the live points under each total and the live state of J12.
        const league = {...LEAGUE_DETAIL, members: [member(1, 20, {livePoints: 15}), member(2, 30, {livePoints: 2}), member(3, 10)]};
        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(null, league)});

        expect(await standingsRows()).toEqual([
            '#1Manager 1 (Tú)Equipo 135 pts+15 en directo',
            '#2Manager 2Equipo 232 pts+2 en directo',
            '#3Manager 3Equipo 310 pts+0 en directo'
        ]);
        expect(screen.getByText('JORNADA 12 EN DIRECTO')).toBeInTheDocument();
        expect(screen.getByText('Actualizado a las 20:42')).toBeInTheDocument();
    });

    it('offers the season and the matchday being played as tabs, and the older matchdays in a selector', async () => {
        // Expected: the tabs "Temporada" (current) and "Jornada 12 EN DIRECTO" (?jornada=12), and matchday 11 in "Otras
        // jornadas".
        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(null)});

        const views = await screen.findByRole('navigation', {name: 'Vista de la clasificación'});
        const [season, matchday] = within(views).getAllByRole('link');
        expect([season.textContent, season.getAttribute('aria-current')]).toEqual(['Temporada', 'page']);
        expect([matchday.textContent, matchday.getAttribute('href')]).toEqual(['Jornada 12EN DIRECTO', '/leagues/5?jornada=12']);
        const others = screen.getByRole('combobox', {name: 'Otras jornadas'});
        expect(within(others).getAllByRole('option').map((option) => option.textContent)).toEqual(['Otras jornadas', 'Jornada 11']);
    });

    it('links the live state of the season total to the ranking of that matchday', async () => {
        // Expected: "JORNADA 12 EN DIRECTO · Ver jornada" pointing to ?jornada=12.
        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(null)});

        expect(await screen.findByRole('link', {name: /Ver jornada/})).toHaveAttribute('href', '/leagues/5?jornada=12');
    });

    it('marks the tab of the matchday shown and the older matchday chosen in the selector', async () => {
        // Expected: with matchday 12 shown its tab is current; with matchday 11 the selector shows it and no tab is current.
        const {unmount} = renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(LIVE_SCORES)});
        expect(await screen.findByRole('link', {name: /Jornada 12/})).toHaveAttribute('aria-current', 'page');
        unmount();

        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(FINAL_SCORES)});
        expect(await screen.findByRole('combobox', {name: 'Otras jornadas'})).toHaveValue('11');
        const views = screen.getByRole('navigation', {name: 'Vista de la clasificación'});
        expect(within(views).getAllByRole('link').map((link) => link.getAttribute('aria-current'))).toEqual([null, null]);
    });

    it('shows a closed matchday with the reward only in the row of the user', async () => {
        // Expected: user 2 (50), user 1 (40, "+4,1 M€ para ti") and user 3 without lineup; no reward for user 2.
        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(FINAL_SCORES)});

        expect(await standingsRows()).toEqual([
            '#1Manager 2Equipo 250 pts',
            '#2Manager 1 (Tú)Equipo 140 pts+4,1 M€ para ti',
            '#3Manager 3Sin alineaciónEquipo 30 pts'
        ]);
        expect(screen.getByText('JORNADA 11 · FINAL')).toBeInTheDocument();
        expect(screen.queryByText(/\+5 M€/)).not.toBeInTheDocument();
    });

    it('links the members to their points of the selected matchday', async () => {
        // Expected: the links keep ?jornada=11.
        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(FINAL_SCORES)});

        const links = within(await screen.findByRole('table')).getAllByRole('link');
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            '/leagues/5/teams/102?jornada=11', '/leagues/5/team?jornada=11', '/leagues/5/teams/103?jornada=11'
        ]);
    });

    it('warns that the points of a matchday being played are provisional and marks an incomplete lineup', async () => {
        // Expected: the provisional notice and the "Incompleta" chip with 9 of 11 starters.
        const nine = Array.from({length: 9}, (_, index) => starter(`MID${index + 1}`, index + 1, 2));
        const scores = {...LIVE_SCORES, teams: [teamScore(1, 23), teamScore(2, 0, {complete: false, starters: nine})]};
        renderWithRouter({path: '/leagues/5', element: <LeagueDetailPage/>, loader: () => withMatchdays(scores)});

        expect(await screen.findByText('Puntos provisionales.')).toBeInTheDocument();
        expect(screen.getByText('Incompleta')).toBeInTheDocument();
        expect(screen.getByText('Equipo 2 · 9 de 11 titulares')).toBeInTheDocument();
    });

    it('shows the invitation and the read-only settings', async () => {
        // Expected: the join code, the free places, 100.000 € per point, captain and multipliers off.
        renderPage();

        expect(await screen.findAllByText('A7KQ2M')).toHaveLength(2);   //Code and under the QR (closed)
        expect(screen.getByText(/Quedan 5 plazas/)).toBeInTheDocument();
        expect(screen.getByText('100.000 €')).toBeInTheDocument();
        expect(screen.getByText('Desactivado')).toBeInTheDocument();
        expect(screen.getByText('Desactivados')).toBeInTheDocument();
    });

    it('hides the rename button when the user cannot rename the league', async () => {
        // Expected: no "Cambiar nombre" button and no owner badge for a member.
        renderPage({...LEAGUE_DETAIL, isOwner: false, canRename: false});

        await screen.findByRole('table');
        expect(screen.queryByRole('button', {name: 'Cambiar nombre'})).not.toBeInTheDocument();
        expect(screen.queryByText('Propietario')).not.toBeInTheDocument();
    });

    it('renames the league from its dialog', async () => {
        // Expected: the dialog starts with the current name and the new name is sent to the action.
        const calls: string[] = [];
        const action = vi.fn(async ({request}: {request: Request}) => {
            calls.push(String((await request.formData()).get('name')));
            return {renamed: true};
        });
        renderPage(LEAGUE_DETAIL, action);

        await userEvent.click(await screen.findByRole('button', {name: 'Cambiar nombre'}));
        const input = screen.getByLabelText('Nuevo nombre');
        expect(input).toHaveValue('Liga de la Facultad');

        await userEvent.clear(input);
        await userEvent.type(input, 'Liga 2026');
        await userEvent.click(screen.getByRole('button', {name: /Guardar nombre/}));

        await waitFor(() => expect(calls).toEqual(['Liga 2026']));
    });
});
