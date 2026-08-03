import { Providers } from '@/app/providers';
import { AppRouter } from '@/app/router';

/**
 * Application root.
 * Providers → Router → AppLayout → Pages
 *
 * Provider tree:
 *   QueryClientProvider  (TanStack Query — all API state)
 *   TooltipProvider      (Radix tooltip context)
 *   Toaster              (toast notifications)
 *
 * Routing: React Router DOM (BrowserRouter) with basename from Vite BASE_URL.
 * Layout:  AppLayout (220px sidebar + main content area).
 */
export default function App() {
  return (
    <Providers>
      <AppRouter />
    </Providers>
  );
}
