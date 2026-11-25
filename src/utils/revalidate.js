import { env } from "../config/env.js";

/**
 * Public service pages are cached by Next.js with the `services` tag. Ask the
 * Next.js app to expire that tag after any change that affects visibility.
 * A failed webhook must not roll back an already-committed database write.
 */
export async function revalidateServicesCache() {
  if (!env.revalidateSecret) {
    console.warn("[revalidate] REVALIDATE_SECRET is not set; public cache was not expired.");
    return;
  }

  try {
    const response = await fetch(`${env.clientUrl.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-revalidate-secret": env.revalidateSecret,
      },
      body: JSON.stringify({ tag: "services" }),
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      console.warn(`[revalidate] Next.js returned ${response.status}; cache may be stale.`);
    }
  } catch (error) {
    console.warn(`[revalidate] Could not reach Next.js: ${error.message}`);
  }
}
