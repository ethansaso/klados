import { Box, Flex, IconButton, Text, TextField } from "@radix-ui/themes";
import { Label } from "radix-ui";
import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { PiCheck, PiEye, PiEyeSlash, PiX } from "react-icons/pi";
import type z from "zod";
import type { newPasswordSchema } from "../../lib/auth/validation";
import { a11yProps, ConditionalAlert } from "./ConditionalAlert";

type NewPasswordValues = z.infer<typeof newPasswordSchema>;

/**
 * Password, confirmation and strength checklist. Must be inside a
 * `FormProvider` whose form includes {@link newPasswordSchema}.
 */
export function NewPasswordFields({ autoFocus }: { autoFocus?: boolean }) {
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<NewPasswordValues>();

  const password = useWatch({ control, name: "password", defaultValue: "" });
  const pwChecks = {
    length: password.length >= 8 && password.length <= 128,
    mixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    digit: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const toggle = (
    <TextField.Slot side="right">
      <ShowPasswordButton
        showPassword={showPassword}
        onToggle={() => setShowPassword((p) => !p)}
      />
    </TextField.Slot>
  );

  return (
    <>
      <Box mb="4">
        <Flex justify="between" align="baseline" mb="1">
          <Label.Root htmlFor="password">Password</Label.Root>
          <ConditionalAlert
            id="password-error"
            message={errors.password?.message}
          />
        </Flex>
        <TextField.Root
          autoFocus={autoFocus}
          id="password"
          // Re-checks the match when the first field is the one corrected
          {...register("password", { deps: ["confirmPassword"] })}
          {...a11yProps("password-error", !!errors.password)}
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
        >
          {toggle}
        </TextField.Root>
      </Box>
      <Box mb="4">
        <Flex justify="between" align="baseline" mb="1">
          <Label.Root htmlFor="confirm-password">Confirm password</Label.Root>
          <ConditionalAlert
            id="confirm-password-error"
            message={errors.confirmPassword?.message}
          />
        </Flex>
        <TextField.Root
          id="confirm-password"
          {...register("confirmPassword")}
          {...a11yProps("confirm-password-error", !!errors.confirmPassword)}
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
        >
          {toggle}
        </TextField.Root>
      </Box>

      <Flex mb="4" gap="2" direction="column">
        <Flex justify="between" gap="2">
          <PasswordCheck met={pwChecks.length} label="8-128 characters" />
          <PasswordCheck met={pwChecks.mixedCase} label="Mixed case" />
        </Flex>
        <Flex justify="between" gap="2">
          <PasswordCheck met={pwChecks.digit} label="At least 1 number" />
          <PasswordCheck met={pwChecks.special} label="At least 1 symbol" />
        </Flex>
      </Flex>
    </>
  );
}

function PasswordCheck({ met, label }: { met: boolean; label: string }) {
  return (
    <Flex align="center" gap="1" flexBasis="50%">
      {met ? (
        <PiCheck aria-hidden color="var(--grass-9)" />
      ) : (
        <PiX aria-hidden color="var(--tomato-9)" />
      )}
      <Text size="2">{label}</Text>
    </Flex>
  );
}

function ShowPasswordButton({
  showPassword,
  onToggle,
}: {
  showPassword: boolean;
  onToggle: () => void;
}) {
  return (
    <IconButton
      variant="ghost"
      type="button"
      size="1"
      aria-label={showPassword ? "Hide password" : "Show password"}
      onClick={onToggle}
    >
      {showPassword ? <PiEyeSlash /> : <PiEye />}
    </IconButton>
  );
}
