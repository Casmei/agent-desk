import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  LayoutDashboardIcon,
  LogOutIcon,
  MessagesSquareIcon,
} from 'lucide-react';
import { authLogout } from '@/api/generated/auth/auth';
import { BrandMark } from '@/components/brand-mark';
import { ConnectionStatus } from '@/components/connection-status';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

const TAB =
  'flex items-center gap-1.5 rounded-lg px-3 py-[7px] text-[13px] font-medium text-[#52525B] hover:bg-muted';
const ACTIVE_TAB =
  'bg-accent font-semibold text-primary outline-1 -outline-offset-1 outline-[#DCE7FD] hover:bg-accent';

export function AppHeader() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await authLogout();
    queryClient.clear();
    void navigate({ to: '/login' });
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-1.5 px-3 md:h-[60px] md:px-5">
      <Link to="/" aria-label="Início" className="mr-3">
        <BrandMark className="size-7 rounded-lg" />
      </Link>

      <nav aria-label="Principal" className="flex gap-1.5">
        <Link
          to="/"
          activeOptions={{ exact: true, includeSearch: false }}
          className={TAB}
          activeProps={{ className: ACTIVE_TAB }}
        >
          <LayoutDashboardIcon className="size-4" />
          Início
        </Link>
        <Link
          to="/conversations"
          className={TAB}
          activeProps={{ className: ACTIVE_TAB }}
        >
          <MessagesSquareIcon className="size-4" />
          Conversas
        </Link>
      </nav>
      <div className="flex-1" />
      <ConnectionStatus />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="ml-1 text-muted-foreground"
            onClick={() => void signOut()}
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
