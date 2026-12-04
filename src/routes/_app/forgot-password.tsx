import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  Card,
  Container,
  Flex,
  Heading,
  Text,
  TextField,
} from "@radix-ui/themes";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Label } from "radix-ui";
import { useState } from "react";
import { type SubmitHandler, useForm } from "react-hook-form";
import z from "zod";
import {
  a11yProps,
  ConditionalAlert,
} from "../../components/inputs/ConditionalAlert";
import { authClient } from "../../lib/auth/authClient";
import { emailSchema } from "../../lib/auth/validation";
import { routeSeo } from "../../lib/utils/head/routeSeo";
import { toast } from "../../lib/utils/toast";

const schema = z.object({ email: emailSchema });
type FormFields = z.infer<typeof schema>;

export const Route = createFileRoute("/_app/forgot-password")({
  beforeLoad: async ({ context }) => {
    if (context.user) {
      throw redirect({ to: "/" });
    }
  },
  head: ({ match }) =>
    routeSeo({
      title: "Forgot Password | Klados",
      canonicalUrl: match.pathname,
    }),
  component: RouteComponent,
});

function RouteComponent() {
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormFields>({
    resolver: zodResolver(schema),
  });

  const onSubmit: SubmitHandler<FormFields> = async ({ email }) => {
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });

    if (error) {
      toast({
        variant: "error",
        description:
          error.status === 429
            ? "Too many requests. Please wait a minute and try again."
            : "Couldn't send a reset link. Please try again.",
      });
      return;
    }

    setSent(true);
  };

  return (
    <Container size="3">
      <Flex justify="center" mt="6">
        <Box style={{ width: 400 }}>
          <Card size="3">
            <Heading size="6" mb="4">
              Reset your password
            </Heading>
            {sent ? (
              <Text as="p">
                If an account exists for that email, we've sent a link to reset
                your password.
              </Text>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)}>
                <Box mb="6">
                  <Flex justify="between" align="baseline" mb="1">
                    <Label.Root htmlFor="email">Email address</Label.Root>
                    <ConditionalAlert
                      id="email-error"
                      message={errors.email?.message}
                    />
                  </Flex>
                  <TextField.Root
                    autoFocus
                    id="email"
                    {...register("email")}
                    {...a11yProps("email-error", !!errors.email)}
                    type="email"
                    autoComplete="email"
                  />
                </Box>
                <Flex justify="end">
                  <Button type="submit" loading={isSubmitting}>
                    Send reset link
                  </Button>
                </Flex>
              </form>
            )}
          </Card>
        </Box>
      </Flex>
    </Container>
  );
}
