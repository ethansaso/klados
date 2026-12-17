import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  Card,
  Container,
  Flex,
  Heading,
  TextField,
} from "@radix-ui/themes";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Label } from "radix-ui";
import { FormProvider, type SubmitHandler, useForm } from "react-hook-form";
import type z from "zod";
import {
  a11yProps,
  ConditionalAlert,
} from "../../components/inputs/ConditionalAlert";
import { NewPasswordFields } from "../../components/inputs/NewPasswordFields";
import { authClient } from "../../lib/auth/authClient";
import {
  emailSchema,
  newPasswordSchema,
  usernameSchema,
} from "../../lib/auth/validation";
import { userQueries } from "../../lib/queries/userQueries";
import { routeSeo } from "../../lib/utils/head/routeSeo";
import { toast } from "../../lib/utils/toast";

const schema = newPasswordSchema.safeExtend({
  username: usernameSchema,
  email: emailSchema,
});
type FormFields = z.infer<typeof schema>;

export const Route = createFileRoute("/_app/signup")({
  beforeLoad: async ({ context }) => {
    const { user } = context;
    if (user) {
      throw redirect({ to: "/" });
    }
  },
  head: ({ match }) =>
    routeSeo({
      title: "Signup | Klados",
      canonicalUrl: match.pathname,
    }),
  component: RouteComponent,
});

function RouteComponent() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const methods = useForm<FormFields>({
    resolver: zodResolver(schema),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = methods;

  const onSubmit: SubmitHandler<FormFields> = async (data) => {
    const { username, email, password } = data;

    const { error } = await authClient.signUp.email({
      email,
      name: username,
      password,
      username,
    });

    if (error) {
      switch (error.code) {
        case "EMAIL_ALREADY_EXISTS":
          toast({
            description: "This email is already registered. Try logging in.",
            variant: "error",
          });
          break;
        case "USERNAME_ALREADY_EXISTS":
          toast({
            description:
              "This username is already taken. Please choose another.",
            variant: "error",
          });
          break;
        default:
          toast({
            description:
              error.message ?? "Sign up failed. Please try again later.",
            variant: "error",
          });
      }
      return;
    }

    await queryClient.invalidateQueries({
      queryKey: userQueries.me().queryKey,
    });
    await queryClient.refetchQueries({ queryKey: userQueries.me().queryKey });

    navigate({
      to: "/verify-email",
    });
  };

  return (
    <Container size="3">
      <Flex justify="center" mt="6">
        <Box style={{ width: 400 }}>
          <Card size="3">
            <Box mb="2">
              <Heading size="6" mb="4">
                Create your account
              </Heading>
            </Box>
            <FormProvider {...methods}>
              <form onSubmit={handleSubmit(onSubmit)}>
                <Box mb="4">
                  <Flex justify="between" align="baseline" mb="1">
                    <Label.Root htmlFor="username">Username</Label.Root>
                    <ConditionalAlert
                      id="username-error"
                      message={errors.username?.message}
                    />
                  </Flex>
                  <TextField.Root
                    autoFocus
                    id="username"
                    {...register("username")}
                    {...a11yProps("username-error", !!errors.username)}
                    type="text"
                  />
                </Box>
                <Box mb="4">
                  <Flex justify="between" align="baseline" mb="1">
                    <Label.Root htmlFor="email">Email address</Label.Root>
                    <ConditionalAlert
                      id="email-error"
                      message={errors.email?.message}
                    />
                  </Flex>
                  <TextField.Root
                    id="email"
                    {...register("email")}
                    {...a11yProps("email-error", !!errors.email)}
                    type="email"
                  ></TextField.Root>
                </Box>
                <NewPasswordFields />

                <Flex justify="end" mt="2">
                  <Button type="submit">Create account</Button>
                </Flex>
              </form>
            </FormProvider>
          </Card>
        </Box>
      </Flex>
    </Container>
  );
}
