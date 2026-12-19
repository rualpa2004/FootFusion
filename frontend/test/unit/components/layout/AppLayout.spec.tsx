import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppLayout } from '../../../../src/components/layout/AppLayout';
import type { UserProfile } from '../../../../src/services/auth.service';
import { renderWithRouter } from '../../../helpers/render-with-router';

// The profile and the summary come from protectedLoader in the app; here they are fixed per test
const auth = vi.hoisted(() => ({profile: {} as UserProfile, summary: {leaguesCount: 2} as {leaguesCount: number} | null}));
vi.mock('../../../../src/hooks/useAuth', () => ({useAuth: () => ({profile: auth.profile})}));
vi.mock('../../../../src/hooks/useManagerSummary', () => ({useManagerSummary: () => auth.summary}));

function renderLayout(role: UserProfile['role'], summary: {leaguesCount: number} | null = {leaguesCount: 2}) {
    auth.summary = summary;
    auth.profile = {id: 1, name: 'ApexManager', email: 'apex@example.com', role, registerDate: '2026-09-15'};
    return renderWithRouter({path: '/home-test', element: <AppLayout/>});
}

describe('AppLayout', () => {
    it('links the user block of the sidebar and the mobile avatar to the profile of a manager', () => {
        // Expected: two links to /profile (sidebar block and mobile avatar).
        const {container} = renderLayout('USER');

        expect(container.querySelectorAll('a[href="/profile"]')).toHaveLength(2);
        expect(screen.getByRole('link', {name: 'Mi perfil'})).toBeInTheDocument();
    });

    it('shows who is signed in without any link to the profile for the administrator', () => {
        // Expected: the name still in the sidebar, but no link to /profile anywhere.
        const {container} = renderLayout('ADMIN');

        expect(screen.getByText('ApexManager')).toBeInTheDocument();
        expect(container.querySelectorAll('a[href="/profile"]')).toHaveLength(0);
    });

    it('links the logo of the sidebar to the public page', () => {
        // Expected: a link named "FootFusion" (the logo image is decorative) pointing to "/".
        renderLayout('USER');

        expect(screen.getByRole('link', {name: 'FootFusion'})).toHaveAttribute('href', '/');
    });

    it('shows how many leagues the user plays under his name', () => {
        // Expected: "2 ligas" and, with a single league, "1 liga".
        const {unmount} = renderLayout('USER');
        expect(screen.getByText('2 ligas')).toBeInTheDocument();
        unmount();

        renderLayout('USER', {leaguesCount: 1});
        expect(screen.getByText('1 liga')).toBeInTheDocument();
    });

    it('hides the number of leagues when it could not be loaded', () => {
        // Expected: the name without any "liga" text.
        renderLayout('USER', null);

        expect(screen.getByText('ApexManager')).toBeInTheDocument();
        expect(screen.queryByText(/^\d+ ligas?$/)).not.toBeInTheDocument();
    });
});
