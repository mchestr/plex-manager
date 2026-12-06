/** @jest-environment node */
import { createHash } from "node:crypto"
import { redeemCode, startAuthorization } from "@/lib/llm/chatgpt/oauth"

const row = { hostId: "test-host", clientId: null, revision: 2 }

it("registers the installation with one-time state, nonce and S256 PKCE, reusing an issued client for reconnect", () => {
  const { url, pending } = startAuthorization("admin", row)
  const query = new URL(url).searchParams
  expect(query.get("client_id")).toBe("dynamic_agent_client")
  expect(query.get("ext_agent_host_id")).toBe("urn:uuid:test-host")
  expect(query.get("redirect_uri")).toBe("http://127.0.0.1:1455/api/openai/callback")
  expect(query.get("scope")?.split(" ")).toContain("chatgpt.tokens.use.direct")
  expect(query.get("code_challenge")).toBe(createHash("sha256").update(pending.verifier).digest("base64url"))
  expect(query.get("state")).toBe(pending.state)
  expect(query.get("nonce")).toBe(pending.nonce)
  const next = startAuthorization("admin", { ...row, clientId: "issued" })
  expect(next.pending.state).not.toBe(pending.state)
  expect(new URL(next.url).searchParams.has("agent_name_hint")).toBe(false)
})

it("refuses a wrong state, a denial, and an unexpected client before exchanging a code", async () => {
  const { pending } = startAuthorization("admin", { ...row, clientId: "issued" })
  for (const query of [
    { state: "wrong", code: "code" },
    { state: pending.state, error: "access_denied" },
    { state: pending.state, code: "code", client_id: "another" },
  ]) {
    await expect(redeemCode(new URLSearchParams(Object.entries(query)), pending)).rejects.toThrow()
  }
})
