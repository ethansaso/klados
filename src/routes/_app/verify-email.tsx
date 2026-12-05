import {
  Box,
  Card,
  Container,
  Flex,
  Heading,
  Link,
  Text,
} from "@radix-ui/themes";
import { createFileRoute, redirect } from "@tanstack/react-router";
import z from "zod";
import { RouterRadixLink } from "../../components/RouterRadixLink";
import { routeSeo } from "../../lib/utils/head/routeSeo";

/** Verification links land here, with `error` set if the link was bad. */
const SearchSchema = z.object({
  error: z.string().optional(),
});

export const Route = createFileRoute("/_app/verify-email")({
  validateSearch: SearchSchema,
  beforeLoad: async ({ context }) => {
    const user = context.user;
    if (user && user.emailVerified) {
      throw redirect({ to: "/" });
    }
  },
  head: ({ match }) =>
    routeSeo({
      title: "Verify Your Email | Klados",
      canonicalUrl: match.pathname,
    }),
  component: RouteComponent,
});

function RouteComponent() {
  const { error } = Route.useSearch();

  return (
    <Container size="3">
      <Flex justify="center" mt="6">
        <Box style={{ width: 400 }}>
          <Card size="3">
            <Heading mb="4">Verify your email address</Heading>
            {error ? (
              <Text as="p" mb="2">
                This verification link is invalid or has expired.{" "}
                <RouterRadixLink to="/login">Please sign in</RouterRadixLink> to
                receive a new one.
              </Text>
            ) : (
              <Text as="p" mb="2">
                Check your email for a link to verify your account. If it has
                expired, sign in again to receive a new one.
              </Text>
            )}
            <Text as="p">
              If you did not receive the email, please check your spam folder or
              contact <Link href="mailto:help@klados.bio">help@klados.bio</Link>
              .
            </Text>
          </Card>
        </Box>
      </Flex>
    </Container>
  );
}
