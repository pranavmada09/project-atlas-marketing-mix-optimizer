import { Link } from 'react-router-dom';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// NavDestinationCard
//
// Premium navigation card used on the Executive Dashboard's "explore next"
// section. Supports keyboard navigation and screen readers.
// May also be reused on the 404 page and onboarding flows.
// ─────────────────────────────────────────────────────────────────────────────

export interface NavDestinationCardProps {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  className?: string;
}

export function NavDestinationCard({
  href,
  label,
  description,
  icon: Icon,
  className,
}: NavDestinationCardProps) {
  return (
    <Link
      to={href}
      className={cn(
        'group flex flex-col gap-4 rounded-xl border border-border bg-card p-6',
        'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-black/30',
        className,
      )}
      aria-label={`Navigate to ${label}`}
    >
      {/* Icon */}
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-muted/50',
          'transition-colors duration-200 group-hover:border-primary/30 group-hover:bg-primary/10',
        )}
      >
        <Icon
          className={cn(
            'h-4 w-4 text-muted-foreground',
            'transition-colors duration-200 group-hover:text-primary',
          )}
        />
      </div>

      {/* Content */}
      <div className="flex-1 space-y-1.5">
        <p className="text-[14px] font-semibold leading-none text-foreground">
          {label}
        </p>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>

      {/* CTA */}
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground/60 group-hover:text-primary transition-colors duration-200">
        <span>Explore</span>
        <ArrowRight
          className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
