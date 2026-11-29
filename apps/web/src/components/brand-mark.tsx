import { BotIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-primary text-primary-foreground',
        className,
      )}
    >
      <BotIcon className="size-[55%]" aria-hidden />
    </span>
  );
}
