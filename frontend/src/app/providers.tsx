import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { CustomScenarioProvider } from '@/state/CustomScenarioProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Do not retry on 4xx errors — surface them immediately
      retry: (failureCount, error) => {
        if (error instanceof Error) {
          const message = error.message.toLowerCase();
          if (message.includes('404') || message.includes('400')) return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
  },
});

interface ProvidersProps {
  children: React.ReactNode;
}

/**
 * Root provider tree.
 * Wrap the entire application in this component once, at the top level.
 */
export function Providers({ children }: ProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <CustomScenarioProvider>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </CustomScenarioProvider>
    </QueryClientProvider>
  );
}
