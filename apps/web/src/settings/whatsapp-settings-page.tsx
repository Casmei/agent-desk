import { useQueryClient } from '@tanstack/react-query';
import {
  ActivityIcon,
  CheckIcon,
  CopyIcon,
  LoaderIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
  UnplugIcon,
} from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  getChannelConnectionsListQueryKey,
  useChannelConnectionsRegisterEvolution,
} from '@/api/generated/channel-connections/channel-connections';
import type { ChannelConnectionResponseDto } from '@/api/generated/model';
import { ApiError } from '@/api/http-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useWhatsappConnection } from './use-whatsapp-connection';

const emptyForm = { baseUrl: '', instanceName: '', apiKey: '' };

type EvolutionSettings = { baseUrl?: string; instanceName?: string };

export function WhatsappSettingsPage() {
  const queryClient = useQueryClient();
  const { connections, connection, status } = useWhatsappConnection();
  const [form, setForm] = useState(emptyForm);
  const [webhookToken, setWebhookToken] = useState<string>();

  const register = useChannelConnectionsRegisterEvolution<Error>({
    mutation: {
      onSuccess: ({ webhookToken: token, ...registered }) => {
        setWebhookToken(token);
        setForm(emptyForm);
        queryClient.setQueryData<ChannelConnectionResponseDto[]>(
          getChannelConnectionsListQueryKey(),
          (current = []) => [...current, registered],
        );
      },
    },
  });

  if (connections.isPending) return null;

  const settings = (connection?.connectorSettings ?? {}) as EvolutionSettings;
  const isDirty = Object.values(form).some(Boolean);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    register.mutate({ data: form });
  }

  function setField(name: keyof typeof emptyForm) {
    return (event: { target: { value: string } }) =>
      setForm((current) => ({ ...current, [name]: event.target.value }));
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
      <header className="flex flex-col gap-1.5 px-5 pt-6 sm:px-8 sm:pt-7">
        <h1 className="text-[22px] font-bold">WhatsApp</h1>
        <p className="text-sm text-muted-foreground">
          Escolha como conectar o número do seu negócio ao agent-desk.
        </p>
      </header>

      <div className="flex flex-1 flex-col px-5 pt-6 sm:px-8">
        {connection && (
          <StatusBanner
            instanceName={settings.instanceName ?? 'O número'}
            status={status.data?.status}
            unreachable={status.isError}
            testing={status.isFetching}
            onTest={() => status.refetch()}
          />
        )}

        <SettingsSection
          title="Provedor"
          description="Como o agent-desk fala com o WhatsApp. Por enquanto, só a Evolution API está disponível."
        >
          <ToggleGroup
            type="single"
            value="evolution"
            variant="outline"
            spacing={0}
            className="grid w-full grid-cols-2 gap-1 rounded-[10px] bg-muted p-1 sm:grid-cols-4"
            aria-label="Provedor"
          >
            <ToggleGroupItem
              value="evolution"
              className="rounded-lg border-0 font-semibold data-[state=on]:bg-background data-[state=on]:shadow-sm"
            >
              Evolution API
            </ToggleGroupItem>
            {['GOWA', 'OpenWA', 'Meta'].map((provider) => (
              <ToggleGroupItem
                key={provider}
                value={provider}
                disabled
                className="gap-1.5 rounded-lg border-0 text-zinc-400 disabled:opacity-100"
              >
                {provider}
                <Badge
                  variant="secondary"
                  className="h-4 bg-zinc-200 px-1.5 text-[10px] text-muted-foreground"
                >
                  em breve
                </Badge>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </SettingsSection>

        <Separator />

        <SettingsSection
          title="Dados da conexão"
          description="Os dados da sua instância da Evolution. A chave da API fica cifrada no seu banco."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="evolution-base-url">
                URL da Evolution
              </FieldLabel>
              <Input
                id="evolution-base-url"
                type="url"
                required
                placeholder="http://evolution:8080"
                disabled={Boolean(connection)}
                value={connection ? (settings.baseUrl ?? '') : form.baseUrl}
                onChange={setField('baseUrl')}
                className="h-10"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="evolution-instance-name">
                Nome da instância
              </FieldLabel>
              <Input
                id="evolution-instance-name"
                required
                placeholder="store"
                disabled={Boolean(connection)}
                value={
                  connection ? (settings.instanceName ?? '') : form.instanceName
                }
                onChange={setField('instanceName')}
                className="h-10"
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="evolution-api-key">Chave da API</FieldLabel>
            <Input
              id="evolution-api-key"
              type="password"
              required
              autoComplete="off"
              disabled={Boolean(connection)}
              placeholder={connection ? '••••••••' : undefined}
              value={connection ? '' : form.apiKey}
              onChange={setField('apiKey')}
              className="h-10 font-mono text-base sm:text-[13px]"
            />
            <FieldDescription>
              {connection
                ? 'Guardada cifrada. Ela nunca volta para a tela.'
                : 'Fica cifrada no seu banco e nunca volta para a tela.'}
            </FieldDescription>
          </Field>
          {register.isError && (
            <FieldError>
              {register.error instanceof ApiError &&
              register.error.status === 400
                ? 'Confira os dados: a URL precisa começar com http:// ou https://.'
                : 'Não foi possível salvar a conexão. Tente de novo.'}
            </FieldError>
          )}
        </SettingsSection>

        {connection && (
          <>
            <Separator />
            <SettingsSection
              title="Webhook"
              description="Cadastre na sua instância da Evolution para o agent-desk receber as mensagens."
            >
              <Field>
                <FieldLabel>URL do webhook</FieldLabel>
                <div className="flex items-center gap-2 rounded-lg border bg-[#F7F8FA] py-1 pr-1 pl-3">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13px]">
                    {webhookUrl(connection.id)}
                  </code>
                  <CopyButton value={webhookUrl(connection.id)} />
                </div>
              </Field>
              <div className="flex flex-col gap-3 rounded-lg bg-[#F7F8FA] px-3.5 py-3 sm:flex-row sm:items-center">
                <div className="flex flex-1 flex-col gap-0.5">
                  <span className="text-[13px] font-medium">
                    Token do webhook
                  </span>
                  {webhookToken ? (
                    <>
                      <code className="font-mono text-[13px] break-all">
                        {webhookToken}
                      </code>
                      <span className="text-xs text-muted-foreground">
                        Copie agora: ele não aparece de novo. Vai no cabeçalho
                        x-webhook-token.
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Enviado no cabeçalho x-webhook-token. Só é mostrado ao
                      gerar.
                    </span>
                  )}
                </div>
                {webhookToken ? (
                  <CopyButton value={webhookToken} />
                ) : (
                  <ComingSoon>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full"
                      disabled
                    >
                      <RefreshCwIcon data-icon="inline-start" />
                      Gerar novo token
                    </Button>
                  </ComingSoon>
                )}
              </div>
            </SettingsSection>

            <Separator />
            <SettingsSection
              title="Desconectar"
              description="O agente para de receber e responder as mensagens deste número."
            >
              <ComingSoon>
                <Button
                  type="button"
                  variant="outline"
                  className="w-fit rounded-full border-destructive/40 text-destructive"
                  disabled
                >
                  <UnplugIcon data-icon="inline-start" />
                  Desconectar número
                </Button>
              </ComingSoon>
            </SettingsSection>
          </>
        )}
      </div>

      {!connection && (
        <footer className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t bg-background px-5 py-3.5 sm:px-8">
          <span className="flex flex-1 items-center gap-2 text-[13px] text-zinc-600">
            {isDirty && (
              <>
                <span className="size-[7px] rounded-full bg-warning" />
                Alterações não salvas
              </>
            )}
          </span>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={!isDirty || register.isPending}
            onClick={() => setForm(emptyForm)}
          >
            Descartar
          </Button>
          <Button
            type="submit"
            className="rounded-full"
            disabled={register.isPending}
          >
            Salvar e testar
          </Button>
        </footer>
      )}
    </form>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 py-7 lg:flex-row lg:gap-12">
      <div className="flex flex-col gap-1.5 lg:w-[300px] lg:shrink-0">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="text-[13px] text-muted-foreground">{description}</p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
    </section>
  );
}

const banners = {
  checking: {
    tone: 'bg-muted border-border text-zinc-600',
    icon: LoaderIcon,
    title: '',
    detail: 'Perguntando à Evolution como está o número.',
  },
  connected: {
    tone: 'bg-success-muted border-success/30 text-success-foreground',
    icon: CheckIcon,
    title: 'está conectada pela Evolution API',
    detail: 'O agente já recebe e responde as mensagens deste número.',
  },
  connecting: {
    tone: 'bg-amber-50 border-amber-300/60 text-amber-700',
    icon: LoaderIcon,
    title: 'está conectando pela Evolution API',
    detail:
      'Termine o pareamento na Evolution, lendo o QR code com o WhatsApp do negócio.',
  },
  disconnected: {
    tone: 'bg-red-50 border-red-300/60 text-red-700',
    icon: UnplugIcon,
    title: 'está desconectada',
    detail: 'Reconecte o número na Evolution para o agente voltar a atender.',
  },
  unreachable: {
    tone: 'bg-red-50 border-red-300/60 text-red-700',
    icon: TriangleAlertIcon,
    title: 'não respondeu',
    detail:
      'A Evolution não respondeu. Confira se ela está no ar e se a URL está certa.',
  },
};

function StatusBanner({
  instanceName,
  status,
  unreachable,
  testing,
  onTest,
}: {
  instanceName: string;
  status: 'connected' | 'connecting' | 'disconnected' | undefined;
  unreachable: boolean;
  testing: boolean;
  onTest: () => void;
}) {
  const state = unreachable ? 'unreachable' : (status ?? 'checking');
  const banner = banners[state];
  const Icon = banner.icon;
  const title =
    state === 'checking'
      ? `Verificando a conexão de ${instanceName}…`
      : `${instanceName} ${banner.title}`;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border px-[18px] py-3.5 sm:flex-row sm:items-center',
        banner.tone,
      )}
    >
      <div className="flex flex-1 items-center gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background">
          <Icon
            className={cn(
              'size-[15px]',
              state === 'checking' && 'animate-spin',
            )}
            aria-hidden
          />
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="text-[13px] font-semibold">{title}</p>
          <p className="text-xs opacity-90">{banner.detail}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit rounded-full border-current/20 bg-background font-semibold text-current"
        disabled={testing}
        onClick={onTest}
      >
        <ActivityIcon data-icon="inline-start" />
        Testar conexão
      </Button>
    </div>
  );
}

function CopyButton({ value }: { value: string }) {
  async function copy() {
    await navigator.clipboard.writeText(value);
    toast.success('Copiado');
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0 bg-background"
      onClick={copy}
    >
      <CopyIcon data-icon="inline-start" />
      Copiar
    </Button>
  );
}

function ComingSoon({ children }: { children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="w-fit" tabIndex={0}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>Em breve: a API ainda não tem essa ação.</TooltipContent>
    </Tooltip>
  );
}

function webhookUrl(connectionId: string) {
  const apiUrl =
    import.meta.env.VITE_API_URL ?? `${window.location.origin}/api`;
  return `${apiUrl}/webhooks/evolution/${connectionId}`;
}
