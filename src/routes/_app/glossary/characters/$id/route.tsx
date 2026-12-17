import { createFileRoute, Outlet } from "@tanstack/react-router";
import z from "zod";
import { characterQueries } from "../../../../../lib/queries/characterQueries";

const ParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const Route = createFileRoute("/_app/glossary/characters/$id")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex,follow" }],
  }),
  params: ParamsSchema,
  loader: async ({ context, params }) => {
    await context.queryClient.query({
      ...characterQueries.detail(params.id),
      staleTime: "static",
    });
    return { id: params.id };
  },
  component: Outlet,
});
