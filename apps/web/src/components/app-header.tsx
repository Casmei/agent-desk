import { Link, useNavigate } from '@tanstack/react-router';
import { LogOutIcon } from 'lucide-react';
import { adminToken } from '@/auth/admin-token';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export function AppHeader() {
  const navigate = useNavigate();

  function signOut() {
    adminToken.clear();
    void navigate({ to: '/login' });
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-1.5 px-3 md:h-[60px] md:px-5">
      <Link to="/" aria-label="Início" className="mr-3">
        <BrandMark className="size-7 rounded-lg" />
      </Link>

      <div className="flex-1" />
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
