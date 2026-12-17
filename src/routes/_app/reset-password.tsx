import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  Card,
  Container,
  Flex,
  Heading,
  Text,
} from "@radix-ui/themes";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FormProvider, type SubmitHandler, useForm } from "react-hook-form";
import z from "zod";
import { NewPasswordFields } from "../../components/inputs/NewPasswordFields";
import { RouterRadixLink } from "../../components/RouterRadixLink";
import { authClient } from "../../lib/auth/authClient";
import { newPasswordSchema } from "../../lib/auth/validation";
import { userQueries } from "../../lib/queries/userQueries";
import { routeSeo } from "../../lib/utils/head/routeSeo";
import { toast } from "../../lib/utils/toast";

type FormFields = z.infer<typeof newPasswordSchema>;

/** better-auth's reset link redirects here with `token`, or `error` if invalid. */
const SearchSchema = z.object({
  token: z.string().optional(),
  error: z.string().optional(),
});

export const Route = createFileRoute("/_app/reset-password")({
  validateSearch: SearchSchema,
  head: ({ match }) =>
    routeSeo({
      title: "Reset Password | Klados",
      canonicalUrl: match.pathname,
    }),
  component: RouteComponent,
});

function RouteComponent() {
  const { token, error } = Route.useSearch();

  return (
    <Container size="3">
      <Flex justify="center" mt="6">
        <Box style={{ width: 400 }}>
          <Card size="3">
            <Heading size="6" mb="4">
              Reset your password
            </Heading>
            {token && !error ? (
              <ResetPasswordForm token={token} />
            ) : (
              <Text as="p">
                This reset link is invalid or has expired.{" "}
                <RouterRadixLink to="/forgot-password">
                  Request a new one
                </RouterRadixLink>
                .
              </Text>
            )}
          </Card>
        </Box>
      </Flex>
    </Container>
  );
}

function ResetPasswordForm({ token }: { token: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const methods = useForm<FormFields>({
    resolver: zodResolver(newPasswordSchema),
  });
  const {
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  const onSubmit: SubmitHandler<FormFields> = async ({ password }) => {
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });

    if (error) {
      toast({
        variant: "error",
        description:
          error.code === "INVALID_TOKEN"
            ? "This reset link is invalid or has expired."
            : "Couldn't reset your password. Please try again.",
      });
      return;
    }

    // A reset revokes every session, which may include this browser's.
    await queryClient.refetchQueries({ queryKey: userQueries.me().queryKey });
    toast({
      variant: "success",
      description: "Password updated. Sign in with your new password.",
    });
    navigate({ to: "/login" });
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <NewPasswordFields autoFocus />
        <Flex justify="end" mt="2">
          <Button type="submit" loading={isSubmitting}>
            Set password
          </Button>
        </Flex>
      </form>
    </FormProvider>
  );
}
