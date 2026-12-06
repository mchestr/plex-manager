import "server-only"

import { CONNECTION_ID, openAIClient, PLAN_SCOPE, RESOURCE } from "@/lib/llm/chatgpt/oauth"
import { prisma } from "@/lib/prisma"

const where = { id: CONNECTION_ID }
const cleared = { accessToken: null, refreshToken: null, expiresAt: null }
const needsSignIn = "Connect your ChatGPT account in AI settings."

/** Read on every request. A row lock serializes rotating refresh tokens across web and worker replicas. */
export async function planAccessToken(): Promise<string> {
  const current = await prisma.chatGPTConnection.findUnique({ where })
  if (!current?.accessToken || !current.refreshToken) throw new Error(needsSignIn)
  if (current.expiresAt && current.expiresAt.getTime() > Date.now() + 60_000) return current.accessToken

  const token = await prisma.$transaction(
    async (tx) => {
      const row = await tx.chatGPTConnection.update({ where, data: { revision: { increment: 0 } } })
      if (!row.refreshToken || !row.clientId) return null
      if (row.accessToken && row.expiresAt && row.expiresAt.getTime() > Date.now() + 60_000) return row.accessToken
      try {
        const client = await openAIClient(row.clientId)
        const tokens = await client.refresh(row.refreshToken, { exchangeBody: { resource: RESOURCE } })
        if (
          !tokens.access_token ||
          !tokens.expires_at ||
          (tokens.scope && !tokens.scope.split(" ").includes(PLAN_SCOPE))
        ) {
          await tx.chatGPTConnection.update({ where, data: cleared })
          return null
        }
        await tx.chatGPTConnection.update({
          where,
          data: {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token ?? row.refreshToken,
            expiresAt: new Date(tokens.expires_at * 1000),
          },
        })
        return tokens.access_token
      } catch (error) {
        const { errors } = await import("openid-client")
        if (!(error instanceof errors.OPError && error.error === "invalid_grant")) {
          // The library error can contain the token exchange. Keep it out of logs.
          return undefined
        }
        await tx.chatGPTConnection.update({ where, data: cleared })
        return null
      }
    },
    { timeout: 20_000 }
  )
  if (token === undefined) throw new Error("ChatGPT token refresh failed")
  if (!token) throw new Error(needsSignIn)
  return token
}

/** Forget the connection locally even when the remote revocation service is unavailable. */
export async function disconnectPlan() {
  return prisma.$transaction(
    async (tx) => {
      const row = await tx.chatGPTConnection.update({ where, data: { revision: { increment: 1 } } })
      let revoked = true
      if (row.refreshToken && row.clientId) {
        try {
          const client = await openAIClient(row.clientId)
          await client.revoke(row.refreshToken, "refresh_token")
        } catch {
          revoked = false
        }
      }
      await tx.chatGPTConnection.update({ where, data: { ...cleared, clientId: null, subject: null, email: null } })
      return revoked
    },
    { timeout: 20_000 }
  )
}
