import { useMutation } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  KeyRoundIcon,
  LockIcon,
} from 'lucide-react';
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
import { LoginShowcase } from './login-showcase';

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
    <div className="flex min-h-svh gap-3 bg-canvas p-0 sm:p-3">
      <main className="flex w-full flex-col bg-background px-6 py-8 sm:rounded-[20px] sm:border sm:px-14 sm:py-10 lg:w-[620px] lg:shrink-0">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-base font-bold">agent-desk</span>
        </div>

        <div className="flex flex-1 items-center justify-center py-12">
          <form
            onSubmit={handleSubmit}
            className="flex w-full max-w-[380px] flex-col gap-7"
          >
            <div className="flex flex-col gap-2.5">
              <span className="mb-1 flex size-11 items-center justify-center rounded-xl border border-[#DCE7FD] bg-accent text-primary">
                <KeyRoundIcon className="size-5" aria-hidden />
              </span>
              <h1 className="text-3xl font-bold tracking-tight">
                Entrar no painel
              </h1>
              <p className="text-[15px] text-muted-foreground">
                Use o token de administração definido na instalação do
                agent-desk.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="admin-token">
                  Token de administração
                </FieldLabel>
                <InputGroup className="h-11 rounded-[10px]">
                  <InputGroupAddon>
                    <LockIcon />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="admin-token"
                    type={showToken ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoFocus
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    aria-invalid={Boolean(error)}
                    className="text-base sm:text-[15px]"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      onClick={() => setShowToken((shown) => !shown)}
                      aria-label={
                        showToken ? 'Esconder token' : 'Mostrar token'
                      }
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
                  className="font-normal text-zinc-600"
                >
                  Manter conectado neste navegador
                </FieldLabel>
              </Field>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={!token || signIn.isPending}
              className="h-11 rounded-full text-[15px] font-semibold shadow-md shadow-primary/20"
            >
              Entrar
              <ArrowRightIcon data-icon="inline-end" />
            </Button>

            <div className="flex gap-2.5 rounded-[10px] bg-[#F7F8FA] px-3.5 py-3 text-[13px]">
              <InfoIcon
                className="mt-0.5 size-[15px] shrink-0 text-muted-foreground"
                aria-hidden
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-zinc-700">
                  Onde encontro o token?
                </span>
                <span className="text-muted-foreground">
                  É o valor da variável{' '}
                  <code className="rounded border bg-background px-1.5 py-px font-mono text-xs text-zinc-700">
                    ADMIN_TOKEN
                  </code>{' '}
                  do servidor.
                </span>
              </div>
            </div>
          </form>
        </div>

        <footer className="flex flex-wrap justify-between gap-2 text-xs text-zinc-400">
          <span>© 2026 agent-desk</span>
          <span>Acesso restrito ao dono do negócio</span>
        </footer>
      </main>

      <LoginShowcase className="hidden lg:flex" />
    </div>
  );
}
