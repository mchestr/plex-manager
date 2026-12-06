/** @jest-environment node */
import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { decode } from "next-auth/jwt"
import { mockReset } from "jest-mock-extended"
import { prismaMock } from "@/__tests__/helpers/prisma-mock"
import { connectChatGPT, disconnectChatGPT } from "@/actions/admin/chatgpt-connection"
import { getBaseUrl, getEnv } from "@/lib/env"
import { COOKIE } from "@/lib/llm/chatgpt/oauth"
import { disconnectPlan } from "@/lib/llm/chatgpt/session"
import { AuditEventType, logAuditEvent } from "@/lib/security/audit-log"
import { isEncryptionConfigured } from "@/lib/security/crypto"
import { consume } from "@/lib/security/rate-limit"

jest.mock("@/lib/prisma", () => require("@/__tests__/helpers/prisma-mock").prismaModule)
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }))
jest.mock("@/lib/auth", () => ({ authOptions: {} }))
jest.mock("next/headers", () => ({ cookies: jest.fn() }))
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }))
jest.mock("@/lib/env", () => ({ ...jest.requireActual("@/lib/env"), getBaseUrl: jest.fn() }))
jest.mock("@/lib/security/rate-limit", () => ({ consume: jest.fn(), actionClientIp: jest.fn() }))
jest.mock("@/lib/security/crypto", () => ({ isEncryptionConfigured: jest.fn() }))
jest.mock("@/lib/llm/chatgpt/session", () => ({ disconnectPlan: jest.fn() }))
jest.mock("@/lib/security/audit-log", () => ({ ...jest.requireActual("@/lib/security/audit-log"), logAuditEvent: jest.fn() }))

const setCookie = jest.fn()
beforeEach(() => {
  jest.replaceProperty(process, "env", { ...process.env, OPENAI_OAUTH_CLIENT_ID: "hosted-client" })
  jest.clearAllMocks()
  mockReset(prismaMock)
  jest.mocked(getServerSession).mockResolvedValue({ user: { id: "admin-1", isAdmin: true }, expires: "" })
  jest.mocked(consume).mockResolvedValue({ ok: true })
  jest.mocked(isEncryptionConfigured).mockReturnValue(true)
  jest.mocked(getBaseUrl).mockReturnValue("https://plex.example")
  jest.mocked(cookies).mockResolvedValue({ set: setCookie } as unknown as Awaited<ReturnType<typeof cookies>>)
})

afterEach(() => jest.restoreAllMocks())

it("binds the sign-in to the admin and stores the PKCE verifier in the encrypted callback cookie", async () => {
  prismaMock.chatGPTConnection.upsert.mockResolvedValue({ hostId: "host", revision: 3, clientId: "client" } as never)
  const result = await connectChatGPT({})
  expect(result.success).toBe(true)
  if (!result.success) throw new Error(result.error)
  const url = new URL(result.data.url)
  expect(url.searchParams.get("redirect_uri")).toBe("https://plex.example/api/openai/callback")
  expect(url.origin).toBe("https://auth.openai.com")
  expect(setCookie).toHaveBeenCalledWith(COOKIE, expect.any(String), {
    path: "/api/openai/complete", httpOnly: true, sameSite: "lax", secure: true, maxAge: 600,
  })
  const pending = await decode({ token: setCookie.mock.calls[0][1], secret: getEnv().NEXTAUTH_SECRET!, salt: COOKIE })
  expect(pending).toMatchObject({ admin: "admin-1", revision: 3, state: url.searchParams.get("state"), verifier: expect.any(String) })
  expect(JSON.stringify(result.data)).not.toContain(pending!.verifier)
})

it("refuses a public callback without a registered client before creating credentials", async () => {
  delete process.env.OPENAI_OAUTH_CLIENT_ID
  await expect(connectChatGPT({})).resolves.toMatchObject({ success: false, code: "VALIDATION", error: expect.stringContaining("OPENAI_OAUTH_CLIENT_ID") })
  expect(prismaMock.chatGPTConnection.upsert).not.toHaveBeenCalled()
  expect(setCookie).not.toHaveBeenCalled()
})

it("requires credential encryption before starting sign-in", async () => {
  jest.mocked(isEncryptionConfigured).mockReturnValue(false)
  await expect(connectChatGPT({})).resolves.toMatchObject({ success: false, code: "VALIDATION" })
  expect(prismaMock.chatGPTConnection.upsert).not.toHaveBeenCalled()
  expect(setCookie).not.toHaveBeenCalled()
})

it("reports remote revocation status and refreshes settings after disconnect", async () => {
  jest.mocked(disconnectPlan).mockResolvedValue(false)
  await expect(disconnectChatGPT({})).resolves.toEqual({ success: true, data: { revoked: false } })
  expect(logAuditEvent).toHaveBeenCalledWith(AuditEventType.CONFIG_CHANGED, "admin-1", { setting: "chatgpt", connected: false })
  expect(revalidatePath).toHaveBeenCalledWith("/admin/ai/settings")
})
