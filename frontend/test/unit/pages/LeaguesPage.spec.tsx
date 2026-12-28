import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ActionFunction } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LeaguesPage } from '../../../src/pages/LeaguesPage';
import type { LeagueOverview } from '../../../src/router/loaders/league';
import { JOINED_LEAGUE, LEAGUE_OVERVIEW } from '../../helpers/league-fixtures';
import { renderWithRouter } from '../../helpers/render-with-router';

vi.mock('../../../src/config/firebase', () => ({auth: {currentUser: null, authStateReady: async () => {}}}));
vi.mock('../../../src/hooks/useManagerSummary', () => ({useManagerSummary: () => ({leaguesCount: 1})}));

function renderPage({
    leagues = [LEAGUE_OVERVIEW],
    pendingJoinCode = null,
    openJoin = false,
    action = vi.fn(async () => null)
}: {leagues?: LeagueOverview[]; pendingJoinCode?: string | null; openJoin?: boolean; action?: ActionFunction} = {}) {
    renderWithRouter({
        path: '/leagues',
        element: <LeaguesPage/>,
        loader: () => ({leagues, pendingJoinCode, openJoin}),
        action,
        routes: [{path: '/leagues/new', element: <p>Create league page</p>}]
    });
    return {action};
}

describe('LeaguesPage', () => {
    it('shows a card for each league of the user', async () => {
        // Expected: its competitions, "5 / 8", the owner badge, the user's team and the link to the league, without
        // the points nor the budget (they belong to the home and team pages).
        renderPage();

        const card = await screen.findByRole('article', {name: 'Liga de la Facultad'});
        expect(within(card).getByRole('link', {name: /Ver liga/})).toHaveAttribute('href', '/leagues/5');
        expect(card).toHaveTextContent('La Liga');
        expect(card).toHaveTextContent('5 / 8');
        expect(card).toHaveTextContent('Propietario');
        expect(card).toHaveTextContent('Los Galácticos');
        expect(card).not.toHaveTextContent('100.000.000 €');
        expect(card).not.toHaveTextContent('pts');
    });

    it('shows all the leagues in a single list', async () => {
        // Expected: "MIS LIGAS (2)" with the owned league and the joined one, only the first with the owner badge.
        renderPage({leagues: [LEAGUE_OVERVIEW, {...LEAGUE_OVERVIEW, id: 6, name: 'Amigos del barrio', isOwner: false}]});

        expect(await screen.findByText('MIS LIGAS (2)')).toBeInTheDocument();
        expect(screen.getAllByRole('article')).toHaveLength(2);
        expect(screen.getByRole('article', {name: 'Amigos del barrio'})).not.toHaveTextContent('Propietario');
    });

    it.each([
        ['disabled', LEAGUE_OVERVIEW, 'CapitánNoMultiplicadorNoPor punto100.000 €'],
        ['enabled', {
            ...LEAGUE_OVERVIEW,
            captainEnabled: true,
            multipliers: {enabled: true, finalMatchdays: 5, factor: 3, target: null},
            pointReward: 200_000
        }, 'CapitánSíMultiplicadorx3Por punto200.000 €']
    ])('summarizes the rules of a league with the options %s', async (_case, league, expected) => {
        // Expected: captain, factor of the multiplier ("No" when disabled) and money per point.
        renderPage({leagues: [league]});

        expect(await screen.findByRole('article', {name: 'Liga de la Facultad'})).toHaveTextContent(expected);
    });

    it('opens the invitation of a league', async () => {
        // Expected: the dialog of the league open with its code and its 3 free places.
        renderPage();

        await userEvent.click(await screen.findByRole('button', {name: /Invitar/}));

        const dialog = screen.getByRole('dialog', {name: 'Invita a «Liga de la Facultad»'});
        expect(dialog).toHaveAttribute('open');
        expect(dialog).toHaveTextContent('A7KQ2M');
        expect(dialog).toHaveTextContent('Quedan 3 plazas');
    });

    it('does not offer to invite to a full league', async () => {
        // Expected: "Liga completa" instead of the button with 8 of 8 members.
        renderPage({leagues: [{...LEAGUE_OVERVIEW, membersCount: 8}]});

        expect(await screen.findByText('Liga completa')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /Invitar/})).not.toBeInTheDocument();
    });

    it('shows the empty state when the user is in no league', async () => {
        // Expected: "Aún no estás en ninguna liga" with the create and join actions.
        renderPage({leagues: []});

        expect(await screen.findByRole('heading', {name: 'Aún no estás en ninguna liga'})).toBeInTheDocument();
        expect(screen.getByRole('link', {name: /Crear liga/})).toHaveAttribute('href', '/leagues/new');
        expect(screen.getByRole('button', {name: /Unirse con código/})).toBeInTheDocument();
    });

    it('opens the join dialog when the user clicks "Unirse con código"', async () => {
        // Expected: the "Unirse a una liga" dialog open with an empty code.
        renderPage();

        await userEvent.click(await screen.findByRole('button', {name: /Unirse con código/}));

        expect(screen.getByRole('dialog', {name: 'Unirse a una liga'})).toHaveAttribute('open');
        expect(screen.getByLabelText('Código de invitación')).toHaveValue('');
    });

    it('opens the join dialog filled in after an invitation link', async () => {
        // Expected: the dialog open by itself with the code "A7KQ2M" already typed.
        renderPage({pendingJoinCode: 'A7KQ2M'});

        await waitFor(() => expect(screen.getByRole('dialog', {name: 'Unirse a una liga'})).toHaveAttribute('open'));
        expect(screen.getByLabelText('Código de invitación')).toHaveValue('A7KQ2M');
    });

    it('opens the empty join dialog when the home page asks for it', async () => {
        // Expected: the dialog open by itself with no code typed.
        renderPage({openJoin: true});

        await waitFor(() => expect(screen.getByRole('dialog', {name: 'Unirse a una liga'})).toHaveAttribute('open'));
        expect(screen.getByLabelText('Código de invitación')).toHaveValue('');
    });

    it('shows the error of the action inside the dialog', async () => {
        // Expected: the "La liga está completa" alert inside the dialog.
        renderPage({action: vi.fn(async () => ({formError: 'La liga está completa: ya tiene 8 equipos.'}))});

        await userEvent.click(await screen.findByRole('button', {name: /Unirse con código/}));
        await userEvent.type(screen.getByLabelText('Código de invitación'), 'ZZZZZ9');
        await userEvent.click(screen.getByRole('button', {name: 'Unirse'}));

        expect(await screen.findByRole('alert')).toHaveTextContent('La liga está completa: ya tiene 8 equipos.');
        expect(screen.getByLabelText('Código de invitación')).toHaveValue('ZZZZZ9');
    });

    it('shows the squad reveal after joining', async () => {
        // Expected: the reveal of the new squad replaces the list.
        renderPage({action: vi.fn(async () => ({joined: JOINED_LEAGUE}))});

        await userEvent.click(await screen.findByRole('button', {name: /Unirse con código/}));
        await userEvent.type(screen.getByLabelText('Código de invitación'), 'A7KQ2M');
        await userEvent.click(screen.getByRole('button', {name: 'Unirse'}));

        expect(await screen.findByRole('heading', {name: /plantilla/})).toBeInTheDocument();
        expect(screen.queryByText('MIS LIGAS (1)')).not.toBeInTheDocument();
    });
});
