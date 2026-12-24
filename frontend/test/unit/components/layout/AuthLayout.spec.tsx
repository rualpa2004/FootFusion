import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthLayout } from '../../../../src/components/layout/AuthLayout';

function renderAt(path: string) {
    const router = createMemoryRouter([{element: <AuthLayout/>, children: [{path, element: <p>Form</p>}]}], {initialEntries: [path]});
    render(<RouterProvider router={router}/>);
    return within(screen.getByRole('banner'));
}

describe('AuthLayout', () => {
    it.each(['/login', '/register'])('links the logo to the public page in %s', (path) => {
        // Expected: the logo of the header goes to "/".
        const header = renderAt(path);

        expect(header.getByRole('link', {name: /FootFusion/})).toHaveAttribute('href', '/');
    });

    it('does not link the logo while the Google sign-up is unfinished', () => {
        // Expected: the logo without a link in /completar-perfil.
        const header = renderAt('/completar-perfil');

        expect(header.getByText('FootFusion')).toBeInTheDocument();
        expect(header.queryByRole('link')).not.toBeInTheDocument();
    });
});
