/** @jest-environment node */

import { mockReset } from "jest-mock-extended"
import { z } from "zod"

import { prismaMock } from "@/__tests__/helpers/prisma-mock"
import { chatWithTools } from "@/lib/llm/chat"
import { planFetch } from "@/lib/llm/chatgpt/model"
import { planAccessToken } from "@/lib/llm/chatgpt/session"
import { generateStructured } from "@/lib/llm/generate-structured"
import { recordUsage } from "@/lib/llm/usage"

jest.mock("@/lib/prisma", () => require("@/__tests__/helpers/prisma-mock").prismaModule)
jest.mock("@/lib/llm/chatgpt/session", () => ({ planAccessToken: jest.fn() }))
jest.mock("@/lib/llm/usage", () => ({ recordUsage: jest.fn() }))

const model = "plan-model"
const upstream = jest.fn<Promise<Response>, Parameters<typeof fetch>>()
const original = global.fetch
beforeEach(() => {
  mockReset(prismaMock)
  upstream.mockReset()
  global.fetch = upstream
  jest.mocked(planAccessToken).mockResolvedValue("renewed-token")
  prismaMock.lLMProvider.findFirst.mockResolvedValue({
    id: "plan",
    purpose: "chat",
    provider: "chatgpt",
    model,
    apiKey: "",
    maxTokens: 1000,
    temperature: 0.7,
    isActive: true,
    baseUrl: null,
    effort: null,
    updatedAt: new Date(0),
    createdAt: new Date(0),
  })
})
afterEach(() => {
  global.fetch = original
})

function completed(output: unknown[]) {
  const response = {
    id: "resp_1",
    created_at: 100,
    model,
    status: "completed",
    output,
    usage: { input_tokens: 25, output_tokens: 15, total_tokens: 40 },
  }
  return new Response(`data: ${JSON.stringify({ type: "response.completed", response })}\n\n`, {
    headers: { "Content-Type": "text/event-stream" },
  })
}

it("sends a developer prompt and namespaced tools with the OAuth token, then returns the tool call", async () => {
  upstream.mockResolvedValueOnce(
    completed([
      {
        type: "function_call",
        id: "fc_1",
        call_id: "call_1",
        name: "get_status",
        namespace: "plex_manager",
        arguments: "{}",
      },
    ])
  )
  const result = await chatWithTools({
    system: "Help the admin",
    messages: [{ role: "user", content: "Get status" }],
    tools: [
      {
        type: "function",
        function: { name: "get_status", description: "Status", parameters: { type: "object", properties: {} } },
      },
    ],
    maxOutputTokens: 500,
    attribution: { userId: "1" },
    usagePrompt: [],
  })
  expect(result).toMatchObject({ ok: true, toolCalls: [{ id: "call_1", function: { name: "get_status" } }] })
  const [url, init] = upstream.mock.calls[0]
  expect(url).toBe("https://api.openai.com/v1/responses")
  expect(new Headers(init?.headers).get("authorization")).toBe("Bearer renewed-token")
  const body = JSON.parse(String(init?.body))
  expect(body).toMatchObject({
    stream: true,
    store: false,
    input: [expect.objectContaining({ role: "developer" }), expect.anything()],
    tools: [{ type: "namespace", tools: [expect.objectContaining({ name: "get_status" })] }],
  })
  expect(body).not.toHaveProperty("max_output_tokens")
  expect(body).not.toHaveProperty("temperature")
  expect(recordUsage).toHaveBeenCalledWith(
    expect.objectContaining({ provider: "chatgpt", cost: 0, usage: expect.objectContaining({ inputTokens: 25 }) })
  )
})

it("validates structured output from the terminal event", async () => {
  upstream.mockResolvedValueOnce(
    completed([
      {
        type: "message",
        id: "msg_1",
        role: "assistant",
        content: [{ type: "output_text", text: '{"summary":"Ready"}', annotations: [] }],
      },
    ])
  )
  const result = await generateStructured({
    purpose: "judge",
    schema: z.object({ summary: z.string() }),
    system: "Review",
    prompt: "A conversation",
    attribution: { userId: "1" },
  })
  expect(result).toMatchObject({ ok: true, value: { output: { summary: "Ready" }, cost: 0 } })
})

it("rejects a truncated stream and refuses another destination before fetching", async () => {
  upstream.mockResolvedValueOnce(new Response('data: {"type":"response.created"}\n\n'))
  await expect(planFetch("https://api.openai.com/v1/responses", { body: "{}" })).rejects.toThrow("final response")
  await expect(planFetch("https://example.com/v1/responses", { body: "{}" })).rejects.toThrow("Invalid ChatGPT request")
  expect(upstream).toHaveBeenCalledTimes(1)
})
