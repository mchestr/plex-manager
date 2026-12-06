/** @jest-environment node */
import { Issuer, TokenSet } from "openid-client"
import { mockReset } from "jest-mock-extended"
import { asTransactionClient, prismaMock } from "@/__tests__/helpers/prisma-mock"
import { openAIClient, RESOURCE } from "@/lib/llm/chatgpt/oauth"
import { disconnectPlan, planAccessToken } from "@/lib/llm/chatgpt/session"

jest.mock("@/lib/prisma", () => require("@/__tests__/helpers/prisma-mock").prismaModule)
jest.mock("@/lib/llm/chatgpt/oauth", () => ({ ...jest.requireActual("@/lib/llm/chatgpt/oauth"), openAIClient: jest.fn() }))

const row = {
  id: "installation", clientId: "client", hostId: "host", subject: "subject", email: null, revision: 1,
  accessToken: "expired-access", refreshToken: "existing-refresh", expiresAt: new Date(0), updatedAt: new Date(0),
}
const client = new new Issuer({ issuer: "https://auth.openai.com" }).Client({ client_id: row.clientId })

beforeEach(() => {
  mockReset(prismaMock)
  jest.mocked(openAIClient).mockResolvedValue(client)
  prismaMock.chatGPTConnection.findUnique.mockResolvedValue(row)
  prismaMock.chatGPTConnection.update.mockResolvedValue(row)
  prismaMock.$transaction.mockImplementation((callback) => callback(asTransactionClient(prismaMock)))
})

afterEach(() => jest.restoreAllMocks())

it("returns a current token without locking or contacting OpenAI", async () => {
  prismaMock.chatGPTConnection.findUnique.mockResolvedValue({ ...row, accessToken: "current", expiresAt: new Date(Date.now() + 120_000) })
  await expect(planAccessToken()).resolves.toBe("current")
  expect(prismaMock.$transaction).not.toHaveBeenCalled()
})

it("keeps the existing refresh token when OpenAI only renews access", async () => {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600
  const refresh = jest.spyOn(client, "refresh").mockResolvedValue(new TokenSet({ access_token: "new-access", expires_at: expiresAt }))
  await expect(planAccessToken()).resolves.toBe("new-access")
  expect(refresh).toHaveBeenCalledWith(row.refreshToken, { exchangeBody: { resource: RESOURCE } })
  expect(prismaMock.chatGPTConnection.update).toHaveBeenLastCalledWith({
    where: { id: row.id }, data: { accessToken: "new-access", refreshToken: row.refreshToken, expiresAt: new Date(expiresAt * 1000) },
  })
})

it("clears credentials when the renewed token loses the plan scope", async () => {
  jest.spyOn(client, "refresh").mockResolvedValue(new TokenSet({ access_token: "new-access", expires_in: 3600, scope: "openid" }))
  await expect(planAccessToken()).rejects.toThrow("Connect your ChatGPT account")
  expect(prismaMock.chatGPTConnection.update).toHaveBeenLastCalledWith({
    where: { id: row.id }, data: { accessToken: null, refreshToken: null, expiresAt: null },
  })
})

it("finishes disconnect locally when OpenAI cannot revoke the refresh token", async () => {
  const revoke = jest.spyOn(client, "revoke").mockRejectedValue(new Error("offline"))
  await expect(disconnectPlan()).resolves.toBe(false)
  expect(revoke).toHaveBeenCalledWith(row.refreshToken, "refresh_token")
  expect(prismaMock.chatGPTConnection.update).toHaveBeenLastCalledWith({
    where: { id: row.id }, data: { accessToken: null, refreshToken: null, expiresAt: null, clientId: null, subject: null, email: null },
  })
})
