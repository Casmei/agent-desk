import {
  ArrowRightLeftIcon,
  ClockIcon,
  MessageCircleIcon,
  PlugIcon,
  SparklesIcon,
  ZapIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const thread = [
  { from: 'contact', text: 'Tem o tênis 38 na cor preta?' },
  { from: 'tool', text: 'Agente consultou o estoque · 320 ms' },
  {
    from: 'agent',
    text: 'Tenho sim! 3 unidades na Loja Centro, por R$ 289,90. Quer que eu reserve?',
  },
  { from: 'contact', text: 'Quero! Pode reservar 🙌' },
  {
    from: 'agent',
    text: 'Reservado ✅ Te mandei o link do Pix. Pode retirar hoje até as 19h.',
  },
] as const;

const highlights = [
  { icon: ZapIcon, label: 'Pronto em minutos', color: 'text-primary' },
  { icon: PlugIcon, label: 'Consulta seus sistemas', color: 'text-agent' },
  { icon: ClockIcon, label: 'Atende 24 horas', color: 'text-success' },
];

export function LoginShowcase({ className }: { className?: string }) {
  return (
    <aside
      aria-hidden
      className={cn(
        'flex-1 flex-col items-center justify-center gap-10 rounded-[20px] border bg-[#F3F6FC] p-16',
        'bg-[radial-gradient(ellipse_140%_120%_at_15%_10%,#DCE7FD,transparent_60%),radial-gradient(ellipse_120%_110%_at_95%_95%,#EDE7FE,transparent_60%)]',
        className,
      )}
    >
      <div className="flex max-w-[540px] flex-col items-center gap-1 text-center">
        <p className="text-[40px] leading-tight font-bold tracking-tight">
          Seu WhatsApp
          <br />
          <span className="text-primary">atendendo sozinho.</span>
        </p>
        <p className="mt-2.5 text-base text-zinc-600">
          Conecte o número, escreva as instruções e pronto: o agente responde,
          consulta seu estoque e só chama você quando precisa.
        </p>
      </div>

      <div className="w-[460px] overflow-hidden rounded-[18px] border bg-background shadow-xl shadow-zinc-900/5">
        <div className="flex items-center gap-2.5 border-b border-zinc-100 px-[18px] py-3.5">
          <span className="relative flex size-8 items-center justify-center rounded-full bg-[#EEF0F3] text-[11px] font-semibold text-zinc-600">
            MS
            <span className="absolute -right-0.5 -bottom-0.5 flex size-3.5 items-center justify-center rounded-full border-2 border-background bg-[#25D366]">
              <MessageCircleIcon className="size-2 text-white" />
            </span>
          </span>
          <div className="flex flex-1 flex-col">
            <span className="text-[13px] font-semibold">Mariana Souza</span>
            <span className="text-[11px] text-zinc-400">
              WhatsApp · Loja Centro
            </span>
          </div>
          <AgentTag className="bg-agent-muted px-2.5 py-0.5">Agente</AgentTag>
        </div>

        <div className="flex flex-col gap-2.5 bg-[#FCFCFD] px-[18px] pt-[18px] pb-5 text-[13px] text-gray-800">
          {thread.map((message) =>
            message.from === 'tool' ? (
              <div key={message.text} className="flex justify-center">
                <span className="flex items-center gap-1.5 rounded-full bg-agent-muted px-3 py-1 text-[11px] font-medium text-agent">
                  <ArrowRightLeftIcon className="size-[11px]" />
                  {message.text}
                </span>
              </div>
            ) : message.from === 'contact' ? (
              <p
                key={message.text}
                className="w-fit rounded-[14px] rounded-bl-[4px] border bg-background px-3 py-2"
              >
                {message.text}
              </p>
            ) : (
              <div key={message.text} className="flex flex-col items-end gap-1">
                <p className="max-w-[284px] rounded-[14px] rounded-br-[4px] bg-[#F1F4FA] px-3 py-2">
                  {message.text}
                </p>
                <AgentTag>Agente de vendas</AgentTag>
              </div>
            ),
          )}
        </div>
      </div>

      <ul className="flex flex-wrap justify-center gap-2.5">
        {highlights.map(({ icon: Icon, label, color }) => (
          <li
            key={label}
            className="flex items-center gap-1.5 rounded-full border bg-white/80 px-3 py-[7px] text-xs font-medium text-zinc-700"
          >
            <Icon className={cn('size-[13px]', color)} />
            {label}
          </li>
        ))}
      </ul>
    </aside>
  );
}

function AgentTag({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'flex items-center gap-1 rounded-full text-[11px] font-semibold text-agent',
        className,
      )}
    >
      <SparklesIcon className="size-[11px]" />
      {children}
    </span>
  );
}
