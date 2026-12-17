import "../../../../assets/styles/pages/guides/viewer.css";

import { Box, Flex, Heading, Separator, Text } from "@radix-ui/themes";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { ReactFlowProvider } from "@xyflow/react";
import z from "zod";
import { GuideViewerCanvas } from "../../../../components/react-flow-guides/GuideViewerCanvas";
import { guideQueries } from "../../../../lib/queries/guideQueries";
import { routeSeo } from "../../../../lib/utils/head/routeSeo";

const ParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const Route = createFileRoute("/_app/guides/$id/")({
  params: ParamsSchema,
  // Guides aren't public yet; the index explains. Remove to reopen viewing.
  beforeLoad: () => {
    throw redirect({ to: "/guides" });
  },
  loader: async ({ context, params }) => {
    const { id } = params;

    const guide = await context.queryClient.query({
      ...guideQueries.detail(id),
      staleTime: "static",
    });

    return { id, guide };
  },
  head: ({ loaderData, match }) =>
    routeSeo({
      title: loaderData
        ? `Guide '${loaderData.guide.name}' | Klados`
        : "Klados",
      description: loaderData?.guide.description.trim() || undefined,
      canonicalUrl: match.pathname,
    }),
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useLoaderData();
  const { data: guide } = useSuspenseQuery(guideQueries.detail(id));

  return (
    <Flex direction="column" flexGrow="1">
      <Box>
        <Flex p="2" direction="column" align="center">
          <Heading size="5" align="center">
            {guide.name}
          </Heading>
          {guide.description && (
            <Text as="p" color="gray" size="2" mt="1" align="center">
              {guide.description}
            </Text>
          )}
        </Flex>
        <Separator orientation="horizontal" size="4" />
      </Box>
      <Box className="guide-viewer">
        <ReactFlowProvider>
          <GuideViewerCanvas graph={guide.rootNode} />
        </ReactFlowProvider>
      </Box>
    </Flex>
  );
}
