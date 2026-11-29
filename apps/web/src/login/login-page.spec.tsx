import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { adminToken } from '@/auth/admin-token';
import { renderWithProviders } from '@/test/render-with-providers';
import { stubFetch } from '@/test/stub-fetch';
import { LoginPage } from './login-page';

function signIn(token: string) {
  fireEvent.change(screen.getByLabelText('Token de administração'), {
    target: { value: token },
  });
  fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
}

describe('LoginPage', () => {
  it('saves the token and enters when the API accepts it', async () => {
    stubFetch([
      { method: 'GET', path: '/channel-connections', status: 200, body: [] },
    ]);
    const onSignedIn = vi.fn();
    renderWithProviders(<LoginPage onSignedIn={onSignedIn} />);

    signIn('valid-token');

    await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    expect(adminToken.read()).toBe('valid-token');
  });

  it('tells the owner when the token is wrong', async () => {
    stubFetch([{ method: 'GET', path: '/channel-connections', status: 401 }]);
    const onSignedIn = vi.fn();
    renderWithProviders(<LoginPage onSignedIn={onSignedIn} />);

    signIn('wrong-token');

    expect(await screen.findByText(/token inválido/i)).toBeTruthy();
    expect(onSignedIn).not.toHaveBeenCalled();
    expect(adminToken.read()).toBeNull();
  });
});
