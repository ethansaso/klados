import { queryOptions } from "@tanstack/react-query";
import { getMeFn } from "../server-fns/users/getMeFn";
import { getUserFn } from "../server-fns/users/getUserFn";
import { listUsersAdminFn } from "../server-fns/users/listUsersAdminFn";
import { listUsersFn } from "../server-fns/users/listUsersFn";

export const userQueries = {
  keyAll: () => ["users"] as const,
  // "name" segment keeps usernames from colliding with "me" and "list"
  keyAllFor: (username: string) =>
    [...userQueries.keyAll(), "name", username] as const,

  me: () =>
    queryOptions({
      queryKey: [...userQueries.keyAll(), "me"] as const,
      queryFn: () => getMeFn(),
      gcTime: 5 * 60_000,
    }),

  list: (page: number, pageSize: number) =>
    queryOptions({
      queryKey: [...userQueries.keyAll(), "list", { page, pageSize }] as const,
      queryFn: () => listUsersFn({ data: { page, pageSize } }),
    }),

  adminList: (page: number, pageSize: number) =>
    queryOptions({
      queryKey: [
        ...userQueries.keyAll(),
        "list",
        "admin",
        { page, pageSize },
      ] as const,
      queryFn: () => listUsersAdminFn({ data: { page, pageSize } }),
    }),

  detail: (username: string) =>
    queryOptions({
      queryKey: [...userQueries.keyAllFor(username), "detail"] as const,
      queryFn: () => getUserFn({ data: { id: username } }),
    }),
};
