/** @jest-environment node */
import { Issuer, TokenSet, errors } from "openid-client"

import { describePg } from "@/__tests__/helpers/integration"
import { withStoredSecrets } from "@/lib/db/encryption-extension"
import * as oauth from "@/lib/llm/chatgpt/oauth"
import { disconnectPlan, planAccessToken } from "@/lib/llm/chatgpt/session"
import { createPrismaClient } from "@/lib/prisma"

jest.mock("@/lib/llm/chatgpt/oauth", () => ({
  ...jest.requireActual("@/lib/llm/chatgpt/oauth"),
  CONNECTION_ID: "chatgpt-integration-test",
  openAIClient: jest.fn(),
}))

let mockDb: ReturnType<typeof createPrismaClient>
jest.mock("@/lib/prisma", () => ({
  ...jest.requireActual("@/lib/prisma"),
  get prisma() {
    return mockDb
  },
}))

describePg("ChatGPT credentials across workers", (databaseUrl) => {
  const originalEnv = process.env
  const id = oauth.CONNECTION_ID
  const client = new new Issuer({ issuer: "https://auth.openai.com" }).Client({ client_id: "test" })

  beforeAll(() => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: databaseUrl,
      ENCRYPTION_KEYS: `test:${Buffer.alloc(32, 73).toString("base64")}`,
    }
    mockDb = createPrismaClient()
    jest.mocked(oauth.openAIClient).mockResolvedValue(client)
  })
  beforeEach(async () => {
    await mockDb.chatGPTConnection.create({
      data: {
        id,
        accessToken: "expired",
        refreshToken: "first-refresh",
        subject: "subject",
        clientId: "test",
        expiresAt: new Date(0),
      },
    })
  })
  afterEach(async () => {
    await mockDb.chatGPTConnection.deleteMany({ where: { id } })
  })
  afterAll(async () => {
    await mockDb.$disconnect()
    jest.restoreAllMocks()
    process.env = originalEnv
  })

  it("performs one refresh for concurrent callers and stores both replacement secrets encrypted", async () => {
    const refresh = jest.spyOn(client, "refresh").mockResolvedValue(
      new TokenSet({
        access_token: "fresh",
        refresh_token: "new-refresh",
        expires_in: 3600,
      })
    )
    expect(await Promise.all([planAccessToken(), planAccessToken()])).toEqual(["fresh", "fresh"])
    expect(refresh).toHaveBeenCalledTimes(1)
    const raw = await withStoredSecrets(async () => await mockDb.chatGPTConnection.findUniqueOrThrow({ where: { id } }))
    expect(raw.accessToken).toMatch(/^enc:/)
    expect(raw.refreshToken).toMatch(/^enc:/)
    const revoke = jest.spyOn(client, "revoke").mockResolvedValue(undefined)
    expect(await disconnectPlan()).toBe(true)
    expect(revoke).toHaveBeenCalledWith("new-refresh", "refresh_token")
    await expect(planAccessToken()).rejects.toThrow("Connect your ChatGPT account")
  })

  it("keeps credentials after a temporary outage and clears a revoked grant", async () => {
    jest
      .spyOn(client, "refresh")
      .mockRejectedValueOnce(new Error("network"))
      .mockRejectedValueOnce(new errors.OPError({ error: "invalid_grant" }))
    await expect(planAccessToken()).rejects.toThrow("refresh failed")
    expect((await mockDb.chatGPTConnection.findUniqueOrThrow({ where: { id } })).refreshToken).toBe("first-refresh")
    await expect(planAccessToken()).rejects.toThrow("Connect your ChatGPT account")
    expect((await mockDb.chatGPTConnection.findUniqueOrThrow({ where: { id } })).refreshToken).toBeNull()
  })
})
