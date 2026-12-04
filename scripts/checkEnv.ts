import "dotenv/config";
import { z } from "zod";

/** Run by `npm start` so a misconfigured deploy fails before migrating or serving. */
async function main() {
  try {
    // Dynamic so the env modules' parse errors land in this catch.
    await import("../src/lib/auth/env");
    await import("../src/lib/storage/env");
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    console.error(`Invalid environment:\n${z.prettifyError(error)}`);
    process.exit(1);
  }
  console.log("Environment OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
