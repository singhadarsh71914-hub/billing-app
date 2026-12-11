/**
 * src/App.tsx
 * Top-level router with ErrorBoundary wrapping all routes.
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import ErrorBoundary from '@/components/ErrorBoundary';
import BillingPage from '@/pages/Billing';
import HistoryPage from '@/pages/History';
import ItemsPage from '@/pages/Items';
import SettingsPage from '@/pages/Settings';
import SummaryPage from '@/pages/Summary';
import { ToastContainer } from '@/components/Toast';

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<BillingPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="summary" element={<SummaryPage />} />
          <Route path="items" element={<ItemsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ToastContainer />
    </ErrorBoundary>
  );
}
