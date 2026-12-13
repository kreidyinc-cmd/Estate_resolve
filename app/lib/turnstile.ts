import "server-only";
import { config } from "@/app/lib/config";

const siteverifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileAction = "contact" | "solicitor_enquiry";

export async function verifyTurnstileToken(
  token: unknown,
  expectedAction: TurnstileAction,
): Promise<{ ok: true } | { ok: false; status: 400 | 503 }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const expectedHostname =
    process.env.TURNSTILE_EXPECTED_HOSTNAME?.trim().toLowerCase() ||
    new URL(config.site.url).hostname.toLowerCase();

  if (!secret || !siteKey || !expectedHostname || /[\s/:*]/.test(expectedHostname)) {
    return { ok: false, status: 503 };
  }

  // Cloudflare's public testing credentials must never validate live traffic.
  if (
    process.env.VERCEL_ENV === "production" &&
    (/^[123]x0{18,}/.test(secret) || /^[123]x0{18,}/.test(siteKey))
  ) {
    return { ok: false, status: 503 };
  }

  if (typeof token !== "string" || !token || token.length > 2048) {
    return { ok: false, status: 400 };
  }

  try {
    const response = await fetch(siteverifyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return { ok: false, status: 503 };

    const result: unknown = await response.json();
    if (!result || typeof result !== "object") {
      return { ok: false, status: 503 };
    }

    const verification = result as Record<string, unknown>;
    return verification.success === true &&
      verification.hostname === expectedHostname &&
      verification.action === expectedAction
      ? { ok: true }
      : { ok: false, status: 400 };
  } catch {
    return { ok: false, status: 503 };
  }
}
