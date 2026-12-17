import { useSuspenseQuery } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { roleHasCuratorRights } from "../lib/auth/utils";
import { userQueries } from "../lib/queries/userQueries";

export function CuratorOnly({ children }: PropsWithChildren) {
  const { data: user } = useSuspenseQuery(userQueries.me());
  if (!user || !roleHasCuratorRights(user.role)) return null;
  return children;
}
