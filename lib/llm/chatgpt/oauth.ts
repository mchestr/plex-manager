import "server-only"

import { createHash, randomBytes } from "node:crypto"
import { z } from "zod"

import { getBaseUrl, getEnv } from "@/lib/env"

export const RESOURCE = "https://api.openai.com/v1"
const ISSUER = "https://auth.openai.com"
export const PLAN_SCOPE = "chatgpt.tokens.use.direct"
export const CONNECTION_ID = "installation"
export const COOKIE = "pm-openai-connect"
export const pendingSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  admin: z.string(),
  clientId: z.string(),
  redirectUri: z.string(),
  revision: z.number().int(),
})
export type PendingConnection = z.infer<typeof pendingSchema>

/** Only OpenAI's local public-client flow accepts dynamic registration. */
export function getChatGPTCallback() {
  let callback: URL
  try {
    callback = new URL("/api/openai/callback", new URL(getBaseUrl()).origin)
  } catch {
    return { redirectUri: null, error: "Set NEXT_PUBLIC_APP_URL to the public HTTPS URL of Plex Manager." }
  }
  const local = callback.protocol === "http:" && ["127.0.0.1", "localhost"].includes(callback.hostname)
  const registered = getEnv().OPENAI_OAUTH_CLIENT_ID
  if (local && !registered) callback.hostname = "127.0.0.1"
  const redirectUri = callback.href
  if (!local && callback.protocol !== "https:")
    return { redirectUri, error: "Set NEXT_PUBLIC_APP_URL to the public HTTPS URL of Plex Manager." }
  if (!local && !registered)
    return { redirectUri, error: "Register this callback with an OpenAI client approved for ChatGPT plan usage and set OPENAI_OAUTH_CLIENT_ID on the server." }
  return { redirectUri, error: null }
}

export function startAuthorization(admin: string, row: { hostId: string; revision: number; clientId: string | null }, redirectUri: string) {
  const registered = getEnv().OPENAI_OAUTH_CLIENT_ID
  const clientId = registered || row.clientId || "dynamic_agent_client"
  const pending = {
    admin,
    clientId,
    redirectUri,
    revision: row.revision,
    state: randomBytes(32).toString("base64url"),
    nonce: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"),
  }
  const url = new URL("/api/accounts/authorize", ISSUER)
  url.search = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    resource: RESOURCE,
    scope: `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(pending.verifier).digest("base64url"),
    state: pending.state,
    nonce: pending.nonce,
    ...(!registered && { ext_agent_host_id: `urn:uuid:${row.hostId}` }),
    ...(clientId === "dynamic_agent_client" && { agent_name_hint: "Plex Manager" }),
  }).toString()
  return { url: url.href, pending }
}

export async function openAIClient(clientId: string) {
  const { Issuer } = await import("openid-client")
  const issuer = await Issuer.discover(ISSUER)
  if (issuer.issuer !== ISSUER) throw new Error("Unexpected OpenAI issuer")
  const secret = getEnv().OPENAI_OAUTH_CLIENT_ID === clientId ? getEnv().OPENAI_OAUTH_CLIENT_SECRET : undefined
  return new issuer.Client({
    client_id: clientId,
    client_secret: secret,
    token_endpoint_auth_method: secret ? "client_secret_basic" : "none",
  })
}

export async function redeemCode(query: URLSearchParams, pending: PendingConnection) {
  const code = query.get("code")
  if (query.get("state") !== pending.state || query.has("error") || !code) throw new Error("Sign-in did not complete")
  const clientId = query.get("client_id") ?? pending.clientId
  if (
    !clientId ||
    clientId === "dynamic_agent_client" ||
    (pending.clientId !== "dynamic_agent_client" && pending.clientId !== clientId)
  ) {
    throw new Error("OpenAI registration did not match")
  }
  const client = await openAIClient(clientId)
  const tokens = await client.callback(
    pending.redirectUri,
    { code, state: pending.state, ...(query.has("iss") && { iss: query.get("iss")! }) },
    {
      state: pending.state,
      nonce: pending.nonce,
      code_verifier: pending.verifier,
    },
    { exchangeBody: { resource: RESOURCE } }
  )
  if (
    !tokens.scope?.split(" ").includes(PLAN_SCOPE) ||
    !tokens.access_token ||
    !tokens.refresh_token ||
    !tokens.expires_at
  ) {
    throw new Error("ChatGPT plan permission is required")
  }
  const claims = tokens.claims()
  return {
    clientId,
    subject: claims.sub,
    email: claims.email ?? null,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: new Date(tokens.expires_at * 1000),
  }
}
