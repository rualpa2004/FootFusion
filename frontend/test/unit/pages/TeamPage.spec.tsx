import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ActionFunction } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { TeamPage } from '../../../src/pages/TeamPage';
import type { MatchdayScores } from '../../../src/services/matchday.service';
import type { Lineup, TeamDetail } from '../../../src/services/team.service';
import { LEAGUE_DETAIL, member } from '../../helpers/league-fixtures';
import { FINAL_SCORES, LIVE_SCORES, myStarters, starter, teamScore } from '../../helpers/matchday-fixtures';
import { renderWithRouter } from '../../helpers/render-with-router';
import { MATCHDAY_12, MY_LINEUP, MY_TEAM, OTHER_TEAM } from '../../helpers/team-fixtures';

//Explained in CreateLeaguePage.spec.tsx
vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));
vi.mock('../../../src/hooks/useManagerSummary', () => ({useManagerSummary: () => ({leaguesCount: 1})}));
// The logged-in user is the owner of MY_TEAM (user 1)
vi.mock('../../../src/hooks/useAuth', () => ({useAuth: () => ({profile: {id: 1, name: 'Manager 1'}})}));

const LEAGUE = {id: 5, name: 'Liga de la Facultad'};
const LOADED_AT = '2026-12-16T19:42:00.000Z';     //20:42 in Madrid

interface PointsData {
    scores: MatchdayScores;
    members: typeof LEAGUE_DETAIL.members;
    factor: number | null;
}

function renderPage(
    {team = MY_TEAM, lineup = MY_LINEUP, points = null}: {team?: TeamDetail; lineup?: Lineup | null; points?: PointsData | null} = {},
    action: ActionFunction = vi.fn(async () => ({saved: MY_LINEUP}))
) {
    renderWithRouter({
        path: '/leagues/5/team',
        element: <TeamPage/>,
        loader: () => ({league: LEAGUE, team, lineup, points, loadedAt: LOADED_AT}),
        action
    });
    return {action};
}

// MY_TEAM is team 21 of user 1; the other members are the ones of the league fixtures (teams 102 and 103)
const MEMBERS = [member(1, 20, {teamId: 21}), member(2, 30), member(3, 10)];

/** The page of my team on a started matchday, with these results of the league. */
function renderPoints(scores: MatchdayScores, {team = MY_TEAM, factor = null}: {team?: TeamDetail; factor?: number | null} = {}) {
    renderPage({team, lineup: {...MY_LINEUP, matchday: scores.matchday, editable: false}, points: {scores, members: MEMBERS, factor}});
}

/** Opens the options menu of a starter and chooses one option. */
async function chooseInMenu(user: ReturnType<typeof userEvent.setup>, playerName: string, option: string) {
    await user.click(await screen.findByRole('button', {name: playerName}));
    await user.click(screen.getByRole('menuitem', {name: option}));
}

describe('TeamPage (own team, next matchday)', () => {
    it('shows the lineup ready to edit, with the lock time, the budget and the 9 formations', async () => {
        // Expected: team name, budget, lock on Tuesday 25/11 at 18:45, 11/11 starters, 9 formations with 4-3-3 checked,
        // the captain marked and no save bar (no changes yet).
        renderPage();

        expect(await screen.findByRole('heading', {name: 'Los Galácticos'})).toBeInTheDocument();
        expect(screen.getByText(/Presupuesto 3\.400\.000 €/)).toBeInTheDocument();
        expect(screen.getByText(/Se bloquea el martes 25\/11 a las 18:45/)).toBeInTheDocument();
        expect(screen.getByRole('status', {name: '11 de 11 titulares'})).toBeInTheDocument();
        expect(screen.getAllByRole('radio')).toHaveLength(9);
        expect(screen.getByRole('radio', {name: '4-3-3'})).toBeChecked();
        expect(screen.getByRole('button', {name: 'FWD 11 (capitán)'})).toBeInTheDocument();
        expect(screen.queryByText('Tienes cambios sin guardar.')).not.toBeInTheDocument();
    });

    it('sends a starter to the bench and marks the empty slot', async () => {
        // Expected: the empty forward slot as "Falta DEL", 10/11 starters and the save bar with "10/11".
        const user = userEvent.setup();
        renderPage();

        await chooseInMenu(user, 'FWD 12', 'Mandar al banquillo');

        expect(screen.getByRole('button', {name: 'Falta DEL: elegir jugador'})).toBeInTheDocument();
        expect(screen.getByRole('status', {name: '10 de 11 titulares'})).toBeInTheDocument();
        expect(screen.getByText('Tienes cambios sin guardar.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /Guardar alineación/})).toHaveTextContent('10/11');
    });

    it('puts a substitute of the squad table in the empty slot of his position', async () => {
        // Expected: after benching FWD 12, clicking FWD 14 in the squad fills the line again (11/11).
        const user = userEvent.setup();
        renderPage();
        await chooseInMenu(user, 'FWD 12', 'Mandar al banquillo');

        await user.click(within(screen.getByRole('table')).getByRole('button', {name: 'FWD 14'}));

        expect(screen.getByRole('status', {name: '11 de 11 titulares'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Falta DEL: elegir jugador'})).not.toBeInTheDocument();
    });

    it('changes the formation leaving empty slots where the squad has no players', async () => {
        // Expected: in 3-5-2 two midfield slots stay empty (the 4th defender and 3rd forward go to the bench): 9/11.
        const user = userEvent.setup();
        renderPage();

        await user.click(await screen.findByRole('radio', {name: '3-5-2'}));

        expect(screen.getAllByRole('button', {name: 'Falta MED: elegir jugador'})).toHaveLength(2);
        expect(screen.getByRole('status', {name: '9 de 11 titulares'})).toBeInTheDocument();
    });

    it('fills an empty slot with the player chosen in the dialog', async () => {
        // Expected: the dialog lists the 4 midfielders and "Alinear" puts the substitute MID 10 in the slot.
        const user = userEvent.setup();
        renderPage();
        await chooseInMenu(user, 'MID 8', 'Mandar al banquillo');

        await user.click(screen.getByRole('button', {name: 'Falta MED: elegir jugador'}));
        const dialog = screen.getByRole('dialog', {name: 'Elegir centrocampista'});
        expect(within(dialog).getAllByRole('radio')).toHaveLength(4);
        await user.click(within(dialog).getByRole('radio', {name: /MID 10/}));
        await user.click(within(dialog).getByRole('button', {name: 'Alinear'}));

        expect(screen.getByRole('button', {name: 'MID 10'})).toBeInTheDocument();
        expect(screen.getByRole('status', {name: '11 de 11 titulares'})).toBeInTheDocument();
    });

    it('changes the captain from the menu of a starter', async () => {
        // Expected: FWD 12 becomes the captain and FWD 11 is no longer.
        const user = userEvent.setup();
        renderPage();

        await chooseInMenu(user, 'FWD 12', 'Hacer capitán');

        expect(screen.getByRole('button', {name: 'FWD 12 (capitán)'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'FWD 11'})).toBeInTheDocument();
    });

    it('does not offer the captain in a league without captain', async () => {
        // Expected: the menu has "Cambiar jugador" and "Mandar al banquillo" only.
        const user = userEvent.setup();
        renderPage({lineup: {...MY_LINEUP, captainEnabled: false, captainId: null}});

        await user.click(await screen.findByRole('button', {name: 'FWD 12'}));

        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Cambiar jugador', 'Mandar al banquillo']);
    });

    it('asks before saving an incomplete lineup and sends it with the matchday being edited', async () => {
        // Expected: the confirmation dialog, then the action receives the 10 starters, no captain change and matchday 13,
        // and the page says it was saved for matchday 13.
        const user = userEvent.setup();
        const {action} = renderPage();
        await chooseInMenu(user, 'DEF 5', 'Mandar al banquillo');

        await user.click(screen.getByRole('button', {name: /Guardar alineación/}));
        const dialog = screen.getByRole('dialog', {name: '¿Guardar la alineación incompleta?'});
        expect(dialog).toHaveTextContent('Te falta 1 titular. Si la jornada 13 empieza así, tu equipo no puntuará en ella.');
        await user.click(within(dialog).getByRole('button', {name: 'Guardar igualmente'}));

        await waitFor(() => expect(action).toHaveBeenCalled());
        const {request} = vi.mocked(action).mock.calls[0][0];
        const body = await request.json();
        expect(body).toMatchObject({formation: '4-3-3', captainId: 11, matchday: 13});
        expect(body.players).toHaveLength(10);
        expect(await screen.findByText('Alineación guardada para la jornada 13.')).toBeInTheDocument();
    });

    it('warns when the lineup was saved for the following matchday', async () => {
        // Expected: the matchday started while editing, so the warning names matchdays 13 and 14.
        const user = userEvent.setup();
        renderPage({}, vi.fn(async () => ({saved: {...MY_LINEUP, matchday: {...MY_LINEUP.matchday, number: 14}}, movedFrom: 13})));
        await chooseInMenu(user, 'FWD 12', 'Hacer capitán');

        await user.click(screen.getByRole('button', {name: /Guardar alineación/}));

        expect(await screen.findByText('La jornada 13 empezó mientras editabas.')).toBeInTheDocument();
        expect(screen.getByText(/Tu alineación se ha guardado para la jornada 14./)).toBeInTheDocument();
    });

    it('shows the error of the backend', async () => {
        // Expected: the Spanish message returned by the action.
        const user = userEvent.setup();
        renderPage({}, vi.fn(async () => ({formError: 'La temporada ha terminado: ya no se pueden cambiar las alineaciones.'})));
        await chooseInMenu(user, 'FWD 12', 'Hacer capitán');

        await user.click(screen.getByRole('button', {name: /Guardar alineación/}));

        expect(await screen.findByRole('alert')).toHaveTextContent('La temporada ha terminado');
    });

    it('discards the changes', async () => {
        // Expected: after "Descartar" the starter is back and the save bar disappears.
        const user = userEvent.setup();
        renderPage();
        await chooseInMenu(user, 'FWD 12', 'Mandar al banquillo');

        await user.click(screen.getByRole('button', {name: 'Descartar'}));

        expect(screen.getByRole('button', {name: 'FWD 12'})).toBeInTheDocument();
        expect(screen.queryByText('Tienes cambios sin guardar.')).not.toBeInTheDocument();
    });
});

describe('TeamPage (matchday selector)', () => {
    it('replaces the gameweek badge of the header with the matchdays of the league', async () => {
        // Expected: one "Jornada" selector with matchdays 13, 12 and 11 (newest first), 13 selected, and no other badge.
        renderPage();

        const selector = await screen.findByRole('combobox', {name: 'Jornada'});
        expect(within(selector).getAllByRole('option').map((option) => option.textContent)).toEqual(['JORNADA 13', 'JORNADA 12 · EN DIRECTO', 'JORNADA 11']);
        expect(selector).toHaveValue('13');
        expect(screen.queryByText('JORNADA 24')).not.toBeInTheDocument();
    });
});

describe('TeamPage (read-only)', () => {
    it('shows the team of another member without budget nor editing', async () => {
        // Expected: owner and rank instead of the budget, no formation selector and starters that can not be clicked.
        renderPage({team: OTHER_TEAM, lineup: {...MY_LINEUP, editable: false}});

        expect(await screen.findByText('de lucia_g · 1.º en la clasificación · 14 / 23 jugadores')).toBeInTheDocument();
        expect(screen.queryByText(/Presupuesto/)).not.toBeInTheDocument();
        expect(screen.queryByRole('radio')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'FWD 12'})).not.toBeInTheDocument();
    });

    it('explains that my lineup of a matchday being played is locked when its points can not be read', async () => {
        // Expected: the "en juego" notice pointing to matchday 13, and no bench.
        renderPage({lineup: {...MY_LINEUP, matchday: MATCHDAY_12, editable: false}});

        expect(await screen.findByText('La jornada 12 está en juego')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'jornada 13'})).toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'BANQUILLO'})).not.toBeInTheDocument();
    });

    it('shows the squad and a notice while the league has no matchdays', async () => {
        // Expected: the notice and the 14 players of the squad, without pitch.
        renderPage({lineup: null});

        expect(await screen.findByText('Todavía no hay jornadas')).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(15);
    });
});

describe('TeamPage (points of a started matchday)', () => {
    const closed = (teams = [teamScore(1, 28, {teamId: 21, reward: 2_800_000, starters: myStarters()}), teamScore(2, 40)]) =>
        ({...FINAL_SCORES, teams});

    it('shows the lineup played with the points of every starter instead of the editor', async () => {
        // Expected: 28 points, final state, 2nd of 3, the reward of my team, the league average (ceil(68 / 3) = 23)
        // and no formation selector nor save bar.
        renderPoints(closed());

        const summary = await screen.findByRole('region', {name: 'Resumen de la jornada 11'});
        expect(summary).toHaveTextContent('FINAL');
        expect(summary).toHaveTextContent('28pts');
        expect(summary).toHaveTextContent('2.º de 3');
        expect(summary).toHaveTextContent('+2,8 M€');
        expect(summary).toHaveTextContent('23 pts');
        expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    });

    it('links the position on the matchday to the ranking of that matchday', async () => {
        // Expected: "2.º de 3" pointing to /leagues/5?jornada=11.
        renderPoints(closed());

        expect(await screen.findByRole('link', {name: /2\.º de 3/})).toHaveAttribute('href', '/leagues/5?jornada=11');
    });

    it('marks the captain with his multiplier and lists the points of each starter', async () => {
        // Expected: the captain on the pitch with 6 points, his "C ×1,5" chip and the list with 4 → 6.
        renderPoints(closed());

        expect(await screen.findByLabelText('Player 11: 6 puntos, capitán')).toHaveTextContent('C ×1,5');
        const list = screen.getByRole('table');
        expect(within(list).getAllByRole('row')).toHaveLength(12);
        expect(within(list).getByText('Athletic Club · capitán ×1,5 (4 → 6)')).toBeInTheDocument();
    });

    it('shows the multiplier of the final matchdays with the factor of the league', async () => {
        // Expected: the "Descenso ×2" chip on the starter of a relegation team.
        const starters = [starter('GK1', 1, 6, {basePoints: 3, zone: 'RELEGATION'})];
        renderPoints(closed([teamScore(1, 0, {teamId: 21, complete: false, starters})]), {factor: 2});

        expect(await screen.findByLabelText('Player 1: 6 puntos')).toHaveTextContent('Descenso ×2');
    });

    it('hides the reward of another member', async () => {
        // Expected: no "Recompensa" fact on the team of user 2.
        renderPoints(closed([teamScore(2, 40, {reward: 4_000_000, starters: myStarters()})]), {team: OTHER_TEAM});

        await screen.findByRole('region', {name: 'Resumen de la jornada 11'});
        expect(screen.queryByText('Recompensa')).not.toBeInTheDocument();
        expect(screen.queryByText(/4 M€/)).not.toBeInTheDocument();
    });

    it('explains why an incomplete lineup scores 0', async () => {
        // Expected: the "INCOMPLETA" state and the explanation with 1 of 11 starters.
        renderPoints(closed([teamScore(1, 0, {teamId: 21, complete: false, starters: [starter('GK1', 1, 6)]})]));

        expect(await screen.findByText('INCOMPLETA')).toBeInTheDocument();
        expect(screen.getByText(/Solo tenía 1 de 11 titulares/)).toBeInTheDocument();
    });

    it('explains that a team without lineup scores 0', async () => {
        // Expected: the "SIN ALINEACIÓN" state and its explanation.
        renderPoints(closed([teamScore(2, 40)]));

        expect(await screen.findByText('SIN ALINEACIÓN')).toBeInTheDocument();
        expect(screen.getByText('No tenía alineación al empezar la jornada, así que no puntúa.')).toBeInTheDocument();
    });

    it('marks the points of a matchday being played as provisional', async () => {
        // Expected: "EN DIRECTO", the update time and "pts provisionales"; no reward yet.
        renderPoints({...LIVE_SCORES, teams: [teamScore(1, 23, {teamId: 21, starters: myStarters()})]});

        const summary = await screen.findByRole('region', {name: 'Resumen de la jornada 12'});
        expect(summary).toHaveTextContent('EN DIRECTO');
        expect(summary).toHaveTextContent('Actualizado a las 20:42');
        expect(summary).toHaveTextContent('pts provisionales');
        expect(screen.queryByText('Recompensa')).not.toBeInTheDocument();
    });
});
