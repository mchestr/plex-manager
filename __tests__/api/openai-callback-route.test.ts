/** @jest-environment node */
import { NextRequest } from "next/server"
import { encode } from "next-auth/jwt"
import { mockReset } from "jest-mock-extended"

import { prismaMock } from "@/__tests__/helpers/prisma-mock"
import { GET as callback } from "@/app/api/openai/callback/route"
import { GET as complete } from "@/app/api/openai/complete/route"
import { getAdminGate } from "@/lib/admin"
import { COOKIE, redeemCode } from "@/lib/llm/chatgpt/oauth"

jest.mock("@/lib/prisma", () => require("@/__tests__/helpers/prisma-mock").prismaModule)
jest.mock("@/lib/env", () => ({ ...jest.requireActual("@/lib/env"), getBaseUrl: () => "https://plex.example.test" }))
jest.mock("@/lib/admin", () => ({ getAdminGate: jest.fn() }))
jest.mock("@/lib/llm/chatgpt/oauth", () => ({ ...jest.requireActual("@/lib/llm/chatgpt/oauth"), redeemCode: jest.fn() }))
jest.mock("@/lib/security/audit-log", () => ({ AuditEventType: { CONFIG_CHANGED: "CONFIG_CHANGED" }, logAuditEvent: jest.fn() }))

beforeEach(() => {
  jest.clearAllMocks()
  mockReset(prismaMock)
  jest.mocked(getAdminGate).mockResolvedValue({ ok: true, session: { user: { id: "admin", isAdmin: true }, expires: "" } })
})

async function finish(admin: string) {
  const token = await encode({
    token: { admin, state: "state", nonce: "nonce", verifier: "verifier", clientId: "issued", redirectUri: "https://plex.example.test/api/openai/callback", revision: 5, isAdmin: false },
    secret: process.env.NEXTAUTH_SECRET!, salt: COOKIE, maxAge: 600,
  })
  return complete(new NextRequest("http://localhost/api/openai/complete?state=state&code=code", { headers: { cookie: `${COOKIE}=${token}` } }))
}

it("only forwards callback fields to the configured application origin", async () => {
  const response = await callback(new NextRequest("https://plex.example.test/api/openai/callback?state=s&code=c&next=https://example.com&access_token=ignore"))
  const target = new URL(response.headers.get("location")!)
  expect(target.origin).toBe("https://plex.example.test")
  expect(target.pathname).toBe("/api/openai/complete")
  expect(Object.fromEntries(target.searchParams)).toEqual({ state: "s", code: "c" })
  expect(response.headers.get("referrer-policy")).toBe("no-referrer")
})

it("requires the admin who started sign-in before redeeming the code", async () => {
  await finish("other-admin")
  jest.mocked(getAdminGate).mockResolvedValue({ ok: false, reason: "forbidden" })
  expect((await finish("admin")).status).toBe(403)
  expect(redeemCode).not.toHaveBeenCalled()
  expect(prismaMock.chatGPTConnection.updateMany).not.toHaveBeenCalled()
})

it("saves only to the matching revision and returns a status without credentials", async () => {
  jest.mocked(redeemCode).mockResolvedValue({ clientId: "issued", subject: "user", email: null, accessToken: "access-secret", refreshToken: "refresh-secret", expiresAt: new Date() })
  prismaMock.chatGPTConnection.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 })
  const response = await finish("admin")
  expect(prismaMock.chatGPTConnection.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "installation", revision: 5, OR: [{ subject: null }, { subject: "user", clientId: "issued" }] },
  }))
  const target = new URL(response.headers.get("location")!)
  expect(target.pathname + target.search).toBe("/admin/ai/settings?chatgpt=connected")
  expect(response.cookies.get(COOKIE)?.value).toBe("")
  expect((await finish("admin")).headers.get("location")).toContain("chatgpt=failed")
})
