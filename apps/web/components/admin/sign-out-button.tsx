import { LogOutIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { useSignOut } from "~/hooks/use-sign-out";

export function SignOutButton() {
  const { handleSignOut, pending } = useSignOut();

  return (
    <Button
      variant="ghost"
      className="text-muted-foreground hover:text-foreground w-full justify-start"
      onClick={() => void handleSignOut()}
      disabled={pending}
    >
      <LogOutIcon />
      Sign out
    </Button>
  );
}
