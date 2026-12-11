import { Navigate, useLocation } from "react-router-dom";

import { trpc } from "~/trpc/client";
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const session = trpc.auth.getSession.useQuery();

  if (session.isLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  if (session.isError || !session.data) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 text-center">
        <p className="text-muted-foreground">
          Couldn&apos;t verify your session. Make sure the API server is running.
        </p>
        <Button variant="outline" onClick={() => void session.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!session.data.user) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  return children;
}
