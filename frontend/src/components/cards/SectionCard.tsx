import React from 'react';
import { cn } from '@/lib/utils';

interface SectionCardProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Remove inner padding — useful when children are tables */
  noPadding?: boolean;
}

/**
 * Generic bordered card container used to group content within a page.
 * Title and action are optional — omit both for a plain container.
 */
export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  noPadding = false,
}: SectionCardProps) {
  const hasHeader = title || action;

  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-border bg-card',
        className,
      )}
    >
      {hasHeader && (
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          {(title || description) && (
            <div className="space-y-0.5">
              {title && (
                <h3 className="text-sm font-semibold text-foreground">
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-xs text-muted-foreground">{description}</p>
              )}
            </div>
          )}
          {action && <div className="ml-4 shrink-0">{action}</div>}
        </div>
      )}

      <div className={cn(!noPadding && 'p-6')}>{children}</div>
    </div>
  );
}
