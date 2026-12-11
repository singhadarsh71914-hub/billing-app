/**
 * src/components/Layout.tsx
 * App shell — sidebar navigation + main content area.
 * Updated with the Daily Summary nav link.
 */

import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Receipt,
  History,
  Settings,
  BookOpen,
  Zap,
  TrendingUp,
} from 'lucide-react';

interface NavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
}

function NavItem({ to, icon, label }: NavItemProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
          isActive
            ? 'bg-brand-600/20 text-brand-400 border border-brand-600/30'
            : 'text-surface-400 hover:text-surface-100 hover:bg-surface-700/60',
        ].join(' ')
      }
    >
      <span className="flex-shrink-0 w-4 h-4">{icon}</span>
      <span>{label}</span>
    </NavLink>
  );
}

export default function Layout() {
  return (
    <div className="flex h-screen bg-surface-950 overflow-hidden">
      {/* ---- Sidebar ---- */}
      <aside className="w-56 flex-shrink-0 flex flex-col bg-surface-900 border-r border-surface-700/50">
        {/* Logo */}
        <div className="px-4 py-5 border-b border-surface-700/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-lg">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-surface-100 leading-none">BillingApp</p>
              <p className="text-[10px] text-surface-500 mt-0.5">Receipt Generator</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 mb-2 text-[10px] font-semibold text-surface-600 uppercase tracking-widest">
            Billing
          </p>
          <NavItem to="/" icon={<Receipt />} label="New Bill" />
          <NavItem to="/history" icon={<History />} label="Bill History" />
          <NavItem to="/summary" icon={<TrendingUp />} label="Daily Summary" />

          <p className="px-3 mt-4 mb-2 text-[10px] font-semibold text-surface-600 uppercase tracking-widest">
            Manage
          </p>
          <NavItem to="/items" icon={<BookOpen />} label="Price Book" />
          <NavItem to="/settings" icon={<Settings />} label="Settings" />
        </nav>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-surface-700/50">
          <p className="text-[10px] text-surface-600">v1.0.0 · Local SQLite</p>
        </div>
      </aside>

      {/* ---- Main content ---- */}
      <main className="flex-1 overflow-y-auto bg-surface-950">
        <Outlet />
      </main>
    </div>
  );
}
