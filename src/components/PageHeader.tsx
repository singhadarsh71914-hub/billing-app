/**
 * src/components/PageHeader.tsx
 * Reusable page header with title, optional subtitle, and action slot.
 */

import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-50 tracking-tight">{title}</h1>
        {subtitle && (
          <p className="mt-1 text-sm text-surface-400">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
