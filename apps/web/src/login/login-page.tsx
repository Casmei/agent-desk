import { useMutation } from '@tanstack/react-query';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { authLogin } from '@/api/generated/auth/auth';
import { ApiError } from '@/api/http-client';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';

export function LoginPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const signIn = useMutation({
    mutationFn: () => authLogin({ email, password, remember }),
    onSuccess: onSignedIn,
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (email && password) signIn.mutate();
  }

  const error = signIn.error ? errorMessageOf(signIn.error) : undefined;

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
              Use o e-mail e a senha do seu acesso.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="email">E-mail</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                autoFocus
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(error)}
              />
            </Field>
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="password">Senha</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(error)}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={
                      showPassword ? 'Esconder senha' : 'Mostrar senha'
                    }
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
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
            disabled={!email || !password || signIn.isPending}
            className="w-full"
          >
            Entrar
          </Button>
        </form>
      </div>
    </main>
  );
}

function errorMessageOf(error: Error): string {
  if (error instanceof ApiError && error.status === 401) {
    return 'E-mail ou senha incorretos.';
  }
  if (error instanceof ApiError && error.status === 429) {
    return 'Muitas tentativas. Espere um minuto e tente de novo.';
  }
  return 'Não foi possível falar com o agent-desk. Tente de novo em instantes.';
}
