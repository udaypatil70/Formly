import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { getAuthEndpoints } from "~/lib/api-origin";

export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  const handleSignOut = async () => {
    setPending(true);
    try {
      const response = await fetch(getAuthEndpoints().signOut, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string;
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? body?.message ?? "Couldn't sign out. Please try again.",
        );
      }

      queryClient.removeQueries();
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't sign out. Please try again.",
      );
      setPending(false);
    }
  };

  return { handleSignOut, pending };
}
