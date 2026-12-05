import { type CSSProperties, useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

/** What a card reads of a query. */
export type QueryState<T> = { data?: T | undefined; isError: boolean };

/** A titled card of the home screen; its title names the region for assistive technology. */
export function InsightCard({
  title,
  subtitle,
  aside,
  className,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'flex flex-col gap-3.5 rounded-xl border border-zinc-200 p-5',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={titleId} className="text-sm font-semibold text-zinc-900">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Marks a number the system does not record yet, or records only partly. */
export function MissingDataBadge({
  label,
  explanation,
}: {
  label: string;
  explanation: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="inline-flex w-fit items-center rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-1.5 py-px text-[11px] font-medium text-zinc-500"
        >
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{explanation}</TooltipContent>
    </Tooltip>
  );
}

/** A bar or a segment that tells its value on hover or focus. */
export function BarTooltip({
  label,
  detail,
  className,
  style,
}: {
  label: string;
  detail: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          role="img"
          aria-label={label}
          tabIndex={0}
          className={cn(
            'outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
          style={style}
        />
      </TooltipTrigger>
      <TooltipContent>{detail}</TooltipContent>
    </Tooltip>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-zinc-100', className)}
    />
  );
}

export function CardError() {
  return (
    <p className="text-xs text-zinc-500">
      Não foi possível carregar. Tente recarregar a página.
    </p>
  );
}
