import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { db } from "../../../db/client";
import * as schema from "../../../db/schema/schema";
import { requireAccountPolicyMiddleware } from "./enforcement";
import { EMAIL_ENABLED } from "./env";
import { sendEmail } from "./resend";

const RESET_TOKEN_TTL_SECONDS = 60 * 60;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: EMAIL_ENABLED,
    resetPasswordTokenExpiresIn: RESET_TOKEN_TTL_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your Klados password",
        text: `Reset your password with this link: ${url}\n\nIt expires in 1 hour. If you didn't request this, you can ignore this email.`,
        html: `<p>Click <a href="${url}">here</a> to reset your password. The link expires in 1 hour.</p><p>If you didn't request this, you can ignore this email.</p>`,
      });
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      // Lands failures (e.g. TOKEN_EXPIRED) on a page that explains them.
      // Set here rather than via client's callbackURL;
      // signIn would redirect to this after every successful sign-in.
      const link = new URL(url);
      link.searchParams.set("callbackURL", "/verify-email");
      await sendEmail({
        to: user.email,
        subject: "Verify your email address",
        text: `Click this link to verify your email: ${link}`,
        html: `<p>Click <a href="${link}">here</a> to verify your email.</p>`,
      });
    },
    sendOnSignUp: true,
    // Unverified sign-ins get a fresh link; this is the resend path.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  plugins: [
    username({
      // validator: only letters/numbers/underscore/dash
      usernameValidator: (u) => /^[A-Za-z0-9_-]+$/.test(u),
      validationOrder: { username: "post-normalization" },
    }),
    tanstackStartCookies(),
  ],
  user: {
    additionalFields: {
      username: { type: "string", required: true, unique: true },
      description: { type: "string", required: false },
      role: {
        type: "string",
        required: true,
        input: false,
        defaultValue: "user",
      },
    },
  },
  hooks: {
    before: requireAccountPolicyMiddleware,
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  // TODO: Logging
  // hooks: {
  //   before: createAuthMiddleware(async (ctx) => { /* audit/log */ }),
  //   after: createAuthMiddleware(async (ctx) => { /* metrics */ }),
  // },
  // onAPIError: { errorURL: "/auth/error" },
  // logger: { level: "error" },
});

export type Session = typeof auth.$Infer.Session;
