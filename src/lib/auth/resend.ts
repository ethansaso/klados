import { Resend } from "resend";
import { authEnv, EMAIL_ENABLED } from "./env";

export const resend =
  EMAIL_ENABLED && authEnv.RESEND_API_KEY
    ? new Resend(authEnv.RESEND_API_KEY)
    : null;
