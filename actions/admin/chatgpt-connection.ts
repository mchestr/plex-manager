"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { encode } from "next-auth/jwt"
import { z } from "zod"

import { adminAction } from "@/lib/actions/define-action"
import { fail, ok } from "@/lib/actions/result"
import { getBaseUrl, getEnv } from "@/lib/env"
import { CONNECTION_ID, COOKIE, getChatGPTCallback, startAuthorization } from "@/lib/llm/chatgpt/oauth"
import { disconnectPlan } from "@/lib/llm/chatgpt/session"
import { prisma } from "@/lib/prisma"
import { AuditEventType, logAuditEvent } from "@/lib/security/audit-log"
import { isEncryptionConfigured } from "@/lib/security/crypto"

export const connectChatGPT = adminAction({
  input: z.object({}),
  rateLimit: { name: "llm:models" },
  fallbackError: "Could not start ChatGPT sign-in",
  handler: async (_, { userId }) => {
    const secret = getEnv().NEXTAUTH_SECRET
    if (!secret || !isEncryptionConfigured())
      return fail("VALIDATION", "Configure encryption for stored credentials before connecting ChatGPT.")
    const callback = getChatGPTCallback()
    if (callback.error !== null) return fail("VALIDATION", callback.error)
    const row = await prisma.chatGPTConnection.upsert({
      where: { id: CONNECTION_ID },
      create: { id: CONNECTION_ID },
      update: {},
      select: { clientId: true, hostId: true, revision: true },
    })
    const { url, pending } = startAuthorization(userId, row, callback.redirectUri)
    const maxAge = 600
    const value = await encode({ token: { ...pending, isAdmin: false }, secret, salt: COOKIE, maxAge })
    const jar = await cookies()
    jar.set(COOKIE, value, {
      httpOnly: true,
      sameSite: "lax",
      secure: getBaseUrl().startsWith("https:"),
      path: "/api/openai/complete",
      maxAge,
    })
    return ok({ url })
  },
})

export const disconnectChatGPT = adminAction({
  input: z.object({}),
  rateLimit: { name: "llm:models" },
  fallbackError: "Could not disconnect ChatGPT",
  handler: async (_, { userId }) => {
    const revoked = await disconnectPlan()
    logAuditEvent(AuditEventType.CONFIG_CHANGED, userId, { setting: "chatgpt", connected: false })
    revalidatePath("/admin/ai/settings")
    return ok({ revoked })
  },
})
