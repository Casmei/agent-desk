import { Link } from '@tanstack/react-router';
import { MessageCircleIcon } from 'lucide-react';

// The design has more groups (Agente, Envio, Integrações); they come in as
// their screens are built.
const groups = [
  {
    title: 'Canais',
    items: [
      { to: '/settings/whatsapp', label: 'WhatsApp', icon: MessageCircleIcon },
    ],
  },
] as const;

export function SettingsNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Configurações" className="flex flex-col gap-7">
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-0.5">
          <h2 className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground">
            {group.title}
          </h2>
          {group.items.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-zinc-700 hover:bg-muted data-[status=active]:bg-accent data-[status=active]:font-semibold data-[status=active]:text-primary"
            >
              <Icon className="size-[15px]" aria-hidden />
              {label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
