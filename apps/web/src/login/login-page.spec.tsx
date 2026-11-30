import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render-with-providers';
import { stubFetch } from '@/test/stub-fetch';
import { LoginPage } from './login-page';

function logIn({ email, password }: { email: string; password: string }) {
  fireEvent.change(screen.getByLabelText('E-mail'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Senha'), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole('button', { name: /entrar/i }));
}

describe('LoginPage', () => {
  it('logs in with the email and the password and enters', async () => {
    const fetchMock = stubFetch([
      { method: 'POST', path: '/auth/login', status: 204 },
    ]);
    const onSignedIn = vi.fn();
    renderWithProviders(<LoginPage onSignedIn={onSignedIn} />);

    logIn({ email: 'ana@loja.com', password: 'a-long-password' });

    await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls[0]!;
    expect(JSON.parse(init?.body as string)).toEqual({
      email: 'ana@loja.com',
      password: 'a-long-password',
      remember: true,
    });
  });

  it('tells the user when the email or the password is wrong', async () => {
    stubFetch([{ method: 'POST', path: '/auth/login', status: 401 }]);
    const onSignedIn = vi.fn();
    renderWithProviders(<LoginPage onSignedIn={onSignedIn} />);

    logIn({ email: 'ana@loja.com', password: 'wrong-password' });

    expect(await screen.findByText(/e-mail ou senha incorretos/i)).toBeTruthy();
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('asks the user to wait after too many attempts', async () => {
    stubFetch([{ method: 'POST', path: '/auth/login', status: 429 }]);
    renderWithProviders(<LoginPage onSignedIn={vi.fn()} />);

    logIn({ email: 'ana@loja.com', password: 'wrong-password' });

    expect(await screen.findByText(/muitas tentativas/i)).toBeTruthy();
  });
});
