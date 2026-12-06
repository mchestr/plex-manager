/** @jest-environment node */
import { generateKeyPairSync, sign } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { Issuer } from "openid-client"

import { redeemCode, startAuthorization } from "@/lib/llm/chatgpt/oauth"

const issuer = "https://auth.openai.com"
const clientId = "oaiapp_test"
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
const redirectUri = "https://plex.example:8443/api/openai/callback"
const { pending } = startAuthorization("admin", { clientId, revision: 0, hostId: "host" }, redirectUri)
let nonce = pending.nonce
let scope = "resource.invoke chatgpt.tokens.use.direct"
let exchange = new URLSearchParams()
const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json")
  if (req.url === "/jwks") {
    res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256" }] }))
    return
  }
  let body = ""
  for await (const chunk of req) body += chunk
  exchange = new URLSearchParams(body)
  const now = Math.floor(Date.now() / 1000)
  const parts = [
    { alg: "RS256", kid: "test" },
    { sub: "owner", iss: issuer, aud: clientId, exp: now + 300, iat: now, nonce },
  ]
  const unsigned = parts.map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".")
  const idToken = `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url")}`
  res.end(
    JSON.stringify({
      id_token: idToken,
      access_token: "access",
      refresh_token: "refresh",
      expires_in: 3600,
      scope,
      token_type: "Bearer",
    })
  )
})
const query = new URLSearchParams({ state: pending.state, client_id: clientId, code: "code" })

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  jest
    .spyOn(Issuer, "discover")
    .mockResolvedValue(new Issuer({ issuer, jwks_uri: origin + "/jwks", token_endpoint: origin + "/token" }))
})
afterAll(async () => {
  jest.restoreAllMocks()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})
beforeEach(() => {
  nonce = pending.nonce
  scope = "resource.invoke chatgpt.tokens.use.direct"
})

it("exchanges with the issued client and PKCE verifier and verifies the signed identity", async () => {
  await expect(redeemCode(query, pending)).resolves.toMatchObject({
    clientId,
    subject: "owner",
    accessToken: "access",
    refreshToken: "refresh",
  })
  expect(Object.fromEntries(exchange)).toMatchObject({
    client_id: clientId,
    grant_type: "authorization_code",
    code_verifier: pending.verifier,
    resource: "https://api.openai.com/v1",
    redirect_uri: redirectUri,
  })
})

it("rejects a mismatched identity nonce and an identity-only grant", async () => {
  nonce = "wrong"
  await expect(redeemCode(query, pending)).rejects.toThrow(/nonce/i)
  nonce = pending.nonce
  scope = "openid profile"
  await expect(redeemCode(query, pending)).rejects.toThrow("plan permission")
})
