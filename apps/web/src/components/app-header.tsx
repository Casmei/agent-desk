import { Link, useNavigate } from '@tanstack/react-router';
import { LogOutIcon, MenuIcon, SettingsIcon } from 'lucide-react';
import { useState } from 'react';
import { adminToken } from '@/auth/admin-token';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { SettingsNav } from '@/settings/settings-nav';
import { useWhatsappConnection } from '@/settings/use-whatsapp-connection';

// The design also has Conversas, Contatos, Agente, Ferramentas, Eventos and
// Uso; they come in as their screens are built.
const tabs = [
  { to: '/settings', label: 'Configurações', icon: SettingsIcon },
] as const;

export function AppHeader() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  function signOut() {
    adminToken.clear();
    void navigate({ to: '/login' });
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-1.5 px-3 md:h-[60px] md:px-5">
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Abrir menu"
          >
            <MenuIcon />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[280px] gap-0">
          <SheetHeader className="flex-row items-center gap-2.5">
            <BrandMark className="size-7 rounded-lg" />
            <SheetTitle>agent-desk</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-7 overflow-y-auto px-4 pb-4">
            <AppTabs
              className="flex-col items-stretch"
              onNavigate={() => setMenuOpen(false)}
            />
            <SettingsNav onNavigate={() => setMenuOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <Link to="/" aria-label="Início" className="mr-3">
        <BrandMark className="size-7 rounded-lg" />
      </Link>
      <AppTabs className="hidden md:flex" />

      <div className="flex-1" />
      <ConnectionStatus />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="ml-1 text-muted-foreground"
            onClick={signOut}
            aria-label="Sair"
          >
            <LogOutIcon />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Sair</TooltipContent>
      </Tooltip>
    </header>
  );
}

function AppTabs({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <nav
      aria-label="Principal"
      className={cn('flex items-center gap-1.5', className)}
    >
      {tabs.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          onClick={onNavigate}
          className="flex items-center gap-1.5 rounded-lg px-3 py-[7px] text-[13px] font-medium text-zinc-600 hover:bg-muted data-[status=active]:bg-accent data-[status=active]:font-semibold data-[status=active]:text-primary [&>svg]:text-muted-foreground data-[status=active]:[&>svg]:text-primary"
        >
          <Icon className="size-[15px]" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

const statusPills = {
  connected: {
    label: 'WhatsApp conectado',
    tone: 'bg-success-muted text-success-foreground',
    dot: 'bg-success',
  },
  connecting: {
    label: 'WhatsApp conectando',
    tone: 'bg-amber-50 text-amber-700',
    dot: 'bg-warning',
  },
  disconnected: {
    label: 'WhatsApp desconectado',
    tone: 'bg-red-50 text-red-700',
    dot: 'bg-destructive',
  },
};

function ConnectionStatus() {
  const { status } = useWhatsappConnection();
  if (!status.data) return null;
  const pill = statusPills[status.data.status];

  return (
    <Link
      to="/settings/whatsapp"
      className={cn(
        'flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium',
        pill.tone,
      )}
    >
      <span className={cn('size-[7px] rounded-full', pill.dot)} />
      <span className="hidden sm:inline">{pill.label}</span>
      <span className="sr-only sm:hidden">{pill.label}</span>
    </Link>
  );
}
