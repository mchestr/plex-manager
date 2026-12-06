import { NextRequest, NextResponse } from "next/server"
import { decode } from "next-auth/jwt"

import { getAdminGate } from "@/lib/admin"
import { withRequestContext } from "@/lib/actions/route"
import { getBaseUrl, getEnv } from "@/lib/env"
import { CONNECTION_ID, COOKIE, pendingSchema, redeemCode } from "@/lib/llm/chatgpt/oauth"
import { prisma } from "@/lib/prisma"
import { AuditEventType, logAuditEvent } from "@/lib/security/audit-log"

async function handleGet(request: NextRequest) {
  const gate = await getAdminGate()
  if (!gate.ok) return new NextResponse(null, { status: gate.reason === "forbidden" ? 403 : 401 })
  const target = new URL("/admin/ai/settings", getBaseUrl())
  let connected = false
  const userId = gate.session.user.id
  try {
    const pending = pendingSchema.parse(
      await decode({ token: request.cookies.get(COOKIE)?.value, secret: getEnv().NEXTAUTH_SECRET!, salt: COOKIE })
    )
    if (pending.admin === userId) {
      const credentials = await redeemCode(request.nextUrl.searchParams, pending)
      const result = await prisma.chatGPTConnection.updateMany({
        where: {
          id: CONNECTION_ID,
          revision: pending.revision,
          OR: [{ subject: null }, { subject: credentials.subject, clientId: credentials.clientId }],
        },
        data: { ...credentials, revision: { increment: 1 } },
      })
      connected = result.count === 1
      if (connected) logAuditEvent(AuditEventType.CONFIG_CHANGED, userId, { setting: "chatgpt", connected: true })
    }
  } catch {
    /* OAuth errors may contain credentials. Only return a fixed status. */
  }
  target.searchParams.set("chatgpt", connected ? "connected" : "failed")
  const response = NextResponse.redirect(target, {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  })
  response.cookies.set(COOKIE, "", { path: "/api/openai/complete", maxAge: 0 })
  return response
}

export const GET = withRequestContext(handleGet)
