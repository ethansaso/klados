import { Avatar, Button, Flex, Heading, Text } from "@radix-ui/themes";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PiPencil } from "react-icons/pi";
import { RoleBadge } from "../../../../components/UserBadge";
import { generateLoginRedirectFromLocation } from "../../../../lib/auth/utils";
import type { UserDTO } from "../../../../lib/domain/users/types";
import {
  meQueryOptions,
  userQueryOptions,
} from "../../../../lib/queries/users";
import { getAvatarUrl } from "../../../../lib/storage/getAvatarUrl";
import { getInitials } from "../../../../lib/utils/formatting/getInitials";
import { routeSeo } from "../../../../lib/utils/head/routeSeo";

export const Route = createFileRoute("/_app/users/$username/")({
  loader: async ({ location, context, params }) => {
    let effectiveUsername = params.username;
    let isMe = false;

    const me = await context.queryClient.query(meQueryOptions());
    if (params.username === "me") {
      if (!me) {
        throw generateLoginRedirectFromLocation(location);
      }
      effectiveUsername = me.username;
    }

    if (me?.username === effectiveUsername) isMe = true;

    const user = await context.queryClient.query({
      ...userQueryOptions(effectiveUsername),
      staleTime: "static",
    });

    return { effectiveUsername, isMe, user };
  },
  head: ({ loaderData, match }) =>
    routeSeo({
      title: loaderData ? `${loaderData.effectiveUsername} | Klados` : "Klados",
      description: loaderData
        ? loaderData.user?.description?.trim() ||
          `${loaderData.effectiveUsername} on Klados.`
        : undefined,
      canonicalUrl: match.pathname,
    }),

  component: UserProfilePage,
});

function preferredDisplay(u: UserDTO) {
  return u.name?.trim() || u.displayUsername || u.username;
}

function UserProfilePage() {
  const { effectiveUsername, isMe } = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const { data: user } = useSuspenseQuery(userQueryOptions(effectiveUsername));

  const joined = new Date(user.createdAt).toLocaleDateString();

  return (
    <div>
      <header>
        <Flex
          justify="between"
          pb="5"
          style={{ borderBottom: "1px solid var(--gray-5)" }}
        >
          <Flex align="end" gap="4">
            <Avatar
              src={getAvatarUrl(user.image)}
              fallback={getInitials(user.name)}
              alt={`${preferredDisplay(user)}`}
              size="7"
              radius="none"
            />
            <Flex direction="column" gap="0">
              <Heading size="7">{preferredDisplay(user)}</Heading>
              <Flex align="center">
                <Text as="div" color="gray">
                  @{user.username}
                </Text>
                <RoleBadge role={user.role} banned={user.banned} ml="2" />
              </Flex>
              <Text as="div" color="gray">
                Joined {joined}
              </Text>
            </Flex>
          </Flex>
          {isMe && (
            <Button onClick={() => navigate({ to: "edit" })}>
              <PiPencil />
              Edit
            </Button>
          )}
        </Flex>
      </header>

      <section style={{ marginTop: 24 }}>
        <div style={{ marginTop: 24 }}>
          <p>
            {user.banned
              ? "This user has been banned for violating our terms of service."
              : (user.description ??
                `${preferredDisplay(user)} hasn't added a description yet.`)}
          </p>
        </div>
      </section>
    </div>
  );
}
