import { NextResponse, connection } from "next/server";

import { publicAiConfig, readAiConfig } from "@/lib/ai/config";

/**
 * What the app can tell a student about its AI setup.
 *
 * This route exists so the interface can be honest without guessing. It reads
 * the configuration on the server and returns the public half of it — whether a
 * provider is available, which model, and the reason it is not available when it
 * is not. The key itself is never read into the response: `publicAiConfig`
 * returns an object with no field that could hold it.
 *
 * It makes no provider call, so it costs nothing and cannot fail on a rate
 * limit. That is deliberate — the status has to be readable precisely when the
 * provider is not working.
 */

export async function GET() {
  // `cacheComponents` is on for this project, so the configuration must be read
  // at request time rather than baked into the prerender. `connection()` is the
  // documented way to opt a handler into that; the older `dynamic` export is
  // rejected by this Next version.
  await connection();

  const config = readAiConfig();

  return NextResponse.json(publicAiConfig(config), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
