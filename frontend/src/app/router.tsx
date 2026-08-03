import type { ReactNode } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { RouteScrollManager } from '@/app/RouteScrollManager';

import ExecutivePage from '@/pages/executive';
import BudgetPage from '@/pages/budget';
import AnalysisPage from '@/pages/analysis';
import ForecastPage from '@/pages/forecast';
import IntelligencePage from '@/pages/intelligence';
import ReportsPage from '@/pages/reports';
import NotFoundPage from '@/pages/not-found';
import { NAV_ITEMS, type AtlasPageId } from '@/config/navigation';

/**
 * Client-side router.
 * basename comes from Vite's BASE_URL, which is set via BASE_PATH in Replit.
 * This keeps routing correct when the app is served from a sub-path.
 *
 * Route ↔ page folder mapping:
 *   /, /budget     → pages/budget      (Budget Workspace — primary landing)
 *   /executive     → pages/executive   (Executive Dashboard)
 *   /analysis      → pages/analysis    (Performance Analysis)
 *   /forecast      → pages/forecast    (Forecast & Scenarios)
 *   /intelligence  → pages/intelligence (Decision Intelligence)
 *   /reports       → pages/reports
 */
export function AppRouter() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '');
  const pageById: Record<AtlasPageId, ReactNode> = {
    'executive-answer': <ExecutivePage />,
    'discovery-studio': <AnalysisPage />,
    'budget-lab': <BudgetPage />,
    'scenario-lab': <ForecastPage />,
    'why-trust-atlas': <IntelligencePage />,
    'executive-brief': <ReportsPage />,
  };

  return (
    <BrowserRouter basename={basename}>
      <RouteScrollManager />
      <AppLayout>
        <Routes>
          {NAV_ITEMS.flatMap((item) =>
            [item.route, ...item.aliases].map((path) => (
              <Route
                key={`${item.id}:${path}`}
                path={path}
                element={pageById[item.id]}
              />
            )),
          )}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}
