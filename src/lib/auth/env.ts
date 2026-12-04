import { z } from "zod";

export const EMAIL_ENABLED =
  process.env.NODE_ENV === "production" ||
  process.env.ENABLE_VERIFICATION_IN_DEV === "true";

/** Will throw if {@link EMAIL_ENABLED} and RESEND_API_KEY is not set */
export const authEnv = z
  .object({
    RESEND_API_KEY: EMAIL_ENABLED ? z.string().min(1) : z.string().optional(),
  })
  .parse(process.env);
