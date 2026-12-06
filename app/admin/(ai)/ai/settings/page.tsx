import type { Metadata } from "next"
import { connection } from "next/server"

import { ChatGPTConnection } from "@/components/admin/settings/chatgpt-connection"
import { LastSaved } from "@/components/admin/settings/last-saved"
import { AiSection } from "@/components/admin/settings/sections/ai-section"
import { AssistantSection } from "@/components/admin/settings/sections/assistant-section"
import { JudgeNightlySection } from "@/components/admin/settings/sections/judge-nightly-section"
import { PageHeader } from "@/components/ui/page-header"
import { assertAdmin } from "@/lib/admin"
import { getAdminSettings } from "@/lib/data/admin-settings"
import { getAssistantSources } from "@/lib/data/assistant-sources"
import { CONNECTION_ID, getChatGPTCallback } from "@/lib/llm/chatgpt/oauth"
import { prisma } from "@/lib/prisma"
import { getSettingsAuditMeta } from "@/lib/settings/audit-meta"
import { getSettingsHealth } from "@/lib/settings/connection-health"

export const metadata: Metadata = { title: "AI settings" }

/**
 * AI settings, the third tab of the AI section: the providers and spend caps,
 * conversation review, and the assistant's sources, moved here from the
 * settings page's AI group with the same props.
 */
export default async function AiSettingsPage({ searchParams }: PageProps<"/admin/ai/settings">) {
  await assertAdmin()
  // The health check reads the clock: render per request, never at build
  await connection()
  const [settings, health, audit, assistantSources, plan, params] = await Promise.all([
    getAdminSettings(),
    getSettingsHealth(),
    getSettingsAuditMeta(),
    getAssistantSources(),
    prisma.chatGPTConnection.findUnique({ where: { id: CONNECTION_ID }, select: { email: true, expiresAt: true, subject: true } }),
    searchParams,
  ])
  // Nothing before a first save, so a read-only section shows no empty footer
  const saved = (id: keyof typeof audit) => audit[id] && <LastSaved id={id} meta={audit[id]} />

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6">
      <PageHeader title="AI settings" data-testid="admin-ai-settings-header" />
      {params.chatgpt === "failed" && <p role="alert">ChatGPT sign-in did not complete. Return to the provider tab to try again.</p>}
      {params.chatgpt === "connected" && <p role="status">ChatGPT connected. Return to the provider tab to choose a model and save.</p>}
      <AiSection
        chatgptConnection={
          <ChatGPTConnection
            connected={Boolean(plan?.expiresAt)}
            hasRegistration={Boolean(plan?.subject)}
            email={plan?.email ?? null}
            callback={getChatGPTCallback()}
          />
        }
        chat={settings.chatLLMProvider}
        wrapped={settings.wrappedLLMProvider}
        judge={settings.judgeLLMProvider}
        llmDisabled={settings.config.llmDisabled}
        caps={{
          perUserUsd: settings.config.llmDailyCapPerUserUsd,
          adminUsd: settings.config.llmDailyCapAdminUsd,
          serverUsd: settings.config.llmDailyCapServerUsd,
        }}
        health={health.ai}
        footerMeta={saved("ai")}
      />
      <JudgeNightlySection
        saved={{
          judgeNightlyEnabled: settings.config.judgeNightlyEnabled,
          judgeSampleRate: settings.config.judgeSampleRate,
          judgeMinTurns: settings.config.judgeMinTurns,
          llmDailyCapJudgeUsd: settings.config.llmDailyCapJudgeUsd,
        }}
        footerMeta={saved("judge")}
      />
      <AssistantSection sources={assistantSources} />
    </div>
  )
}
