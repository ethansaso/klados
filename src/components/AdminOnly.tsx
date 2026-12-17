import { useSuspenseQuery } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { roleIsAdmin } from "../lib/auth/utils";
import { userQueries } from "../lib/queries/userQueries";

export function AdminOnly({ children }: PropsWithChildren) {
  const { data: user } = useSuspenseQuery(userQueries.me());
  if (!user || !roleIsAdmin(user.role)) return null;
  return children;
}
