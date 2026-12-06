/** @jest-environment node */
import { createHash } from "node:crypto"
import { getChatGPTCallback, redeemCode, startAuthorization } from "@/lib/llm/chatgpt/oauth"

const row = { hostId: "test-host", clientId: null, revision: 2 }
const localCallback = "http://127.0.0.1:3000/api/openai/callback"
afterEach(() => jest.restoreAllMocks())

it("uses the configured public app URL and port, and requires a hosted client for that URL", () => {
  jest.replaceProperty(process, "env", { ...process.env, NEXT_PUBLIC_APP_URL: "https://plex.example:8443", NEXTAUTH_URL: "http://localhost:3000", OPENAI_OAUTH_CLIENT_ID: "" })
  const redirectUri = "https://plex.example:8443/api/openai/callback"
  expect(getChatGPTCallback()).toEqual({ redirectUri, error: expect.stringContaining("OPENAI_OAUTH_CLIENT_ID") })
  process.env.OPENAI_OAUTH_CLIENT_ID = "hosted-client"
  expect(getChatGPTCallback()).toEqual({ redirectUri, error: null })
  const { url, pending } = startAuthorization("admin", row, redirectUri)
  const query = new URL(url).searchParams
  expect(query.get("client_id")).toBe("hosted-client")
  expect(query.has("ext_agent_host_id")).toBe(false)
  expect(query.get("redirect_uri")).toBe(redirectUri)
  expect(pending.redirectUri).toBe(redirectUri)
})

it("uses NEXTAUTH_URL for a hosted server when the public app URL is unset", () => {
  jest.replaceProperty(process, "env", { ...process.env, NEXT_PUBLIC_APP_URL: "", NEXTAUTH_URL: "https://plex.example", OPENAI_OAUTH_CLIENT_ID: "registered" })
  expect(getChatGPTCallback()).toEqual({ redirectUri: "https://plex.example/api/openai/callback", error: null })
})

it("uses the configured local port for dynamic registration on a local app URL", () => {
  jest.replaceProperty(process, "env", { ...process.env, NEXT_PUBLIC_APP_URL: "", NEXTAUTH_URL: "http://localhost:3000", OPENAI_OAUTH_CLIENT_ID: "" })
  expect(getChatGPTCallback()).toEqual({ redirectUri: localCallback, error: null })
})


it("registers the installation with one-time state, nonce and S256 PKCE, reusing an issued client for reconnect", () => {
  const { url, pending } = startAuthorization("admin", row, localCallback)
  const query = new URL(url).searchParams
  expect(query.get("client_id")).toBe("dynamic_agent_client")
  expect(query.get("ext_agent_host_id")).toBe("urn:uuid:test-host")
  expect(query.get("redirect_uri")).toBe(localCallback)
  expect(query.get("scope")?.split(" ")).toContain("chatgpt.tokens.use.direct")
  expect(query.get("code_challenge")).toBe(createHash("sha256").update(pending.verifier).digest("base64url"))
  expect(query.get("state")).toBe(pending.state)
  expect(query.get("nonce")).toBe(pending.nonce)
  const next = startAuthorization("admin", { ...row, clientId: "issued" }, localCallback)
  expect(next.pending.state).not.toBe(pending.state)
  expect(new URL(next.url).searchParams.has("agent_name_hint")).toBe(false)
})

it("refuses a wrong state, a denial, and an unexpected client before exchanging a code", async () => {
  const { pending } = startAuthorization("admin", { ...row, clientId: "issued" }, localCallback)
  for (const query of [
    { state: "wrong", code: "code" },
    { state: pending.state, error: "access_denied" },
    { state: pending.state, code: "code", client_id: "another" },
  ]) {
    await expect(redeemCode(new URLSearchParams(Object.entries(query)), pending)).rejects.toThrow()
  }
})
