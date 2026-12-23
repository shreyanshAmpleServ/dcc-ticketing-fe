import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { AuthProvider } from './AuthContext';
import { TicketProvider } from './TicketContext';
import { BrowserRouter } from 'react-router-dom';
import { NotificationProvider } from './NotificationContext';
import { ThemeProvider } from './ThemeContext';

const ContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10 * 1000,
            refetchOnWindowFocus: true,
            refetchOnMount: true,
            refetchInterval: false,
            gcTime: 60 * 1000
          }
        }
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <NotificationProvider>
              <TicketProvider>{children}</TicketProvider>
            </NotificationProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

export default ContextProvider;
