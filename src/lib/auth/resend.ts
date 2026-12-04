import * as Sentry from "@sentry/tanstackstart-react";
import { Resend } from "resend";
import { authEnv, EMAIL_ENABLED } from "./env";

type AuthEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

const FROM = "no-reply@klados.bio";

const resend =
  EMAIL_ENABLED && authEnv.RESEND_API_KEY
    ? new Resend(authEnv.RESEND_API_KEY)
    : null;

/**
 * Throws on failure. better-auth only logs errors thrown from its email
 * callbacks, and Sentry doesn't capture logs, so failures are reported here.
 */
export async function sendEmail(email: AuthEmail) {
  // Null only when email is off; authEnv requires the key otherwise.
  if (!resend) {
    console.log(`[DEV] Email to ${email.to}: ${email.subject}\n${email.text}`);
    return;
  }

  const { error } = await resend.emails.send({ from: FROM, ...email });
  if (error) {
    const failure = new Error(`Resend ${error.name}: ${error.message}`, {
      cause: error,
    });
    Sentry.captureException(failure, { tags: { area: "email" } });
    throw failure;
  }
}
