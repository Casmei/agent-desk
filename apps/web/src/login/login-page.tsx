import { useMutation } from '@tanstack/react-query';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { channelConnectionsList } from '@/api/generated/channel-connections/channel-connections';
import { ApiError } from '@/api/http-client';
import { adminToken } from '@/auth/admin-token';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';

export function LoginPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(true);
  const [showToken, setShowToken] = useState(false);

  // No route checks a token on its own: a cheap authenticated read tells
  // whether the API accepts it.
  const signIn = useMutation({
    mutationFn: (candidate: string) =>
      channelConnectionsList({ headers: { 'x-admin-token': candidate } }),
    onSuccess: (_, candidate) => {
      adminToken.save(candidate, { remember });
      onSignedIn();
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (token) signIn.mutate(token);
  }

  const error = signIn.error
    ? signIn.error instanceof ApiError && signIn.error.status === 401
      ? 'Token inválido. Confira o valor de ADMIN_TOKEN no servidor.'
      : 'Não foi possível falar com o agent-desk. Tente de novo em instantes.'
    : undefined;

  return (
    <main className="flex min-h-svh items-center justify-center bg-canvas px-4 py-10">
      <div className="flex w-full max-w-[400px] flex-col items-center gap-6">
        <div className="flex items-center gap-2.5">
          <BrandMark className="size-7 rounded-lg" />
          <span className="text-base font-semibold">agent-desk</span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-5 rounded-lg border bg-card p-6 shadow-xs"
        >
          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl font-semibold tracking-tight">Entrar</h1>
            <p className="text-sm text-muted-foreground">
              Use o token de administração para continuar.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="admin-token">
                Token de administração
              </FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="admin-token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  aria-invalid={Boolean(error)}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setShowToken((shown) => !shown)}
                    aria-label={showToken ? 'Esconder token' : 'Mostrar token'}
                  >
                    {showToken ? <EyeOffIcon /> : <EyeIcon />}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="remember"
                checked={remember}
                onCheckedChange={(checked) => setRemember(checked === true)}
              />
              <FieldLabel
                htmlFor="remember"
                className="font-normal text-muted-foreground"
              >
                Manter conectado neste navegador
              </FieldLabel>
            </Field>
          </div>

          <Button
            type="submit"
            disabled={!token || signIn.isPending}
            className="w-full"
          >
            Entrar
          </Button>
        </form>

        <p className="text-center text-[13px] text-muted-foreground">
          O token fica na variável{' '}
          <code className="font-mono text-xs text-foreground">ADMIN_TOKEN</code>{' '}
          do servidor.
        </p>
      </div>
    </main>
  );
}
