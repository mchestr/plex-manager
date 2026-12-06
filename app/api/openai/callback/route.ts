import { NextRequest, NextResponse } from "next/server"

import { withRequestContext } from "@/lib/actions/route"
import { getBaseUrl } from "@/lib/env"

// Loopback callbacks may arrive through a port forward. Finish on the canonical
// origin where the admin signed in and where the pending PKCE cookie lives.
async function handleGet(request: NextRequest) {
  const target = new URL("/api/openai/complete", getBaseUrl())
  for (const key of ["state", "code", "client_id", "error", "iss"]) {
    const value = request.nextUrl.searchParams.get(key)
    if (value) target.searchParams.set(key, value)
  }
  return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
}

export const GET = withRequestContext(handleGet)
