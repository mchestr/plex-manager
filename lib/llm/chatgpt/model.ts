import "server-only"

import { createOpenAI } from "@ai-sdk/openai"
import { z } from "zod"

import { RESOURCE } from "@/lib/llm/chatgpt/oauth"
import { planAccessToken } from "@/lib/llm/chatgpt/session"

const responseURL = `${RESOURCE}/responses`
const terminal = z.object({ type: z.enum(["response.completed", "response.incomplete"]), response: z.looseObject({}) })

/** The plan endpoint requires SSE. Return its terminal Responses object to the SDK's generate path,
 * which already handles structured output, tool calls, incomplete responses and token accounting.
 * @internal
 */
export const planFetch: typeof fetch = async (url, init) => {
  if (String(url) !== responseURL || typeof init?.body !== "string") throw new Error("Invalid ChatGPT request")
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${await planAccessToken()}`)
  headers.set("Accept", "text/event-stream")
  const response = await fetch(responseURL, {
    ...init,
    headers,
    redirect: "error",
    body: JSON.stringify({ ...JSON.parse(init.body), stream: true, store: false }),
  })
  if (!response.ok)
    return Response.json({ error: { message: "ChatGPT plan request failed" } }, { status: response.status })
  if (!response.body) throw new Error("Empty ChatGPT stream")
  const { EventSourceParserStream } = await import("eventsource-parser/stream")
  const events = response.body.pipeThrough(new TextDecoderStream()).pipeThrough(new EventSourceParserStream())
  for await (const event of events) {
    if (event.data === "[DONE]") break
    const value = JSON.parse(event.data)
    if (value.type === "error" || value.type === "response.failed") throw new Error("ChatGPT plan request failed")
    const result = terminal.safeParse(value)
    if (result.success) return Response.json(result.data.response)
  }
  throw new Error("ChatGPT stream ended before a final response")
}

export function chatGPTModel(model: string) {
  // planFetch supplies the current OAuth credential. Never load an API key from the environment.
  return createOpenAI({ baseURL: RESOURCE, apiKey: "oauth", fetch: planFetch }).responses(model)
}
