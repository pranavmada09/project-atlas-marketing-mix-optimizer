import React from "react";

interface PageHeaderProps {
  title: string;
  description: string;
  scenario?: string;
  lastUpdated?: string;
  dataCoverage?: string;
  actions?: React.ReactNode;
}

const PageHeader = ({
  title,
  description,
  scenario,
  lastUpdated,
  dataCoverage,
  actions,
}: PageHeaderProps) => {
  return (
    <div className="flex flex-col gap-3 border-b border-border px-8 py-6 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        {(scenario || lastUpdated || dataCoverage) && (
          <p className="mt-2 text-xs text-muted-foreground">
            {[scenario, lastUpdated, dataCoverage].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
};

export default PageHeader;
