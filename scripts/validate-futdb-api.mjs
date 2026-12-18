import { validateFutDbReadAccess } from "./futdb-client.mjs";

const apiKey = process.env.FUTDB_API_KEY;
const baseUrl = process.env.FUTDB_API_BASE_URL || "https://api.fut-db.com";

try {
  const report = await validateFutDbReadAccess({ apiKey, baseUrl });
  console.log(JSON.stringify(report, null, 2));
  console.log("\nValidation only. No Firestore or production data was changed.");
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  if (error?.status === 401) {
    console.error("The API key was rejected. Check the FUTDB_API_KEY repository secret.");
  } else if (error?.status === 402 || error?.status === 403) {
    console.error("This endpoint may require a different account permission or subscription.");
  } else if (error?.status === 429) {
    console.error("The API rate limit was reached. Respect the provider retry-after value.");
  }
  process.exitCode = 1;
}
