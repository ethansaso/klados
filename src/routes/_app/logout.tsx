import { createFileRoute, redirect } from "@tanstack/react-router";
import { authClient } from "../../lib/auth/authClient";
import { userQueries } from "../../lib/queries/userQueries";

export const Route = createFileRoute("/_app/logout")({
  beforeLoad: async ({ context, preload }) => {
    // ! Prevents hovering from logging out
    if (preload) return;
    await authClient.signOut();
    context.queryClient.setQueryData(userQueries.me().queryKey, null);
    context.queryClient.invalidateQueries({
      queryKey: userQueries.me().queryKey,
    });
    throw redirect({ to: "/" });
  },
  component: () => null,
});
