import { type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { useAppState } from '@/lib/store';
import { toDateKey } from '@/lib/dates';
import Welcome from '@/components/welcome';
import TabBar from '@/components/tab-bar';
import { Croissant } from '@/components/illustrations';
import Plaisirs from '@/pages/plaisirs';
import Desserts from '@/pages/desserts';
import Addition from '@/pages/addition';
import Carnet from '@/pages/carnet';

const queryClient = new QueryClient();

function Loading() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-5">
      <div className="animate-bounce"><Croissant size={52} /></div>
      <div className="w-full max-w-sm space-y-3">
        <div className="h-8 w-2/3 animate-pulse rounded-full bg-muted" />
        <div className="h-40 animate-pulse rounded-3xl bg-muted/70" />
      </div>
      <p className="font-display italic text-muted-foreground">On sort le carnet du placard…</p>
    </div>
  );
}

function Shell() {
  const { status, state, error, readOnly } = useAppState();
  if (status === 'loading') return <Loading />;
  const showWelcome = state.settings.lastWelcomeDate !== toDateKey();
  return (
    <>
      {status === 'error' && (
        <div className="pt-safe mx-4 mt-2 rounded-2xl bg-[hsl(354_82%_94%)] px-4 py-3 text-[14px] text-[hsl(354_57%_36%)]" data-testid="status-storage-error">
          {readOnly
            ? 'Tes données enregistrées n’ont pas pu être lues. Pour ne pas les écraser, rien ne sera enregistré tant que l’app ne les a pas relues.'
            : 'Le stockage local ne répond pas : tes changements ne seront pas gardés après fermeture. Exporte tes données dans L’Addition.'}
          <button className="ml-2 underline" onClick={() => location.reload()} data-testid="button-retry-storage">Réessayer</button>
          {error ? <span className="sr-only">{error}</span> : null}
        </div>
      )}
      <main className="mx-auto min-h-[100dvh] w-full max-w-lg overflow-x-hidden pb-[calc(env(safe-area-inset-bottom)+110px)]">
        <RoutedErrorBoundary>
          <Switch>
            <Route path="/" component={Plaisirs} />
            <Route path="/desserts" component={Desserts} />
            <Route path="/addition" component={Addition} />
            <Route path="/carnet" component={Carnet} />
            <Route component={NotFound} />
          </Switch>
        </RoutedErrorBoundary>
      </main>
      <TabBar />
      <AnimatePresence>{showWelcome && <Welcome key="welcome" />}</AnimatePresence>
    </>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Shell />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
