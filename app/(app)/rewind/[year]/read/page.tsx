import type { Metadata, Route } from "next"
import { notFound, redirect } from "next/navigation"
import { z } from "zod"

import { ArchiveActions, ArchiveArticle } from "@/components/rewind/article/archive-article"
import { ArticleDocument } from "@/components/rewind/article/article-document"
import { rewindName, serverName } from "@/lib/brand"
import { prisma } from "@/lib/prisma"
import { copyText, plain } from "@/lib/rewind/article/blocks"
import { articleSections } from "@/lib/rewind/article/sections"
import { volumeLine } from "@/lib/rewind/pages/facts"
import { safeReturnPath } from "@/lib/rewind/return-to"
import { pageMetrics } from "@/lib/rewind/typeset/metrics"
import { selectedCut, type Cut } from "@/lib/rewind/editions"
import { loadRewindYearView } from "@/lib/rewind/year-view"
import { getAppSettings } from "@/lib/settings/app-settings"
import { NO_SCRIPT_STREAM } from "@/lib/ui/no-script-stream"
import { yearParamSchema } from "@/lib/validations/params"
import { windowLine } from "@/lib/wrapped/copy/templates"
import { listCompletedRewindYears } from "@/lib/wrapped/season"
import { getSession } from "@/lib/data/session"

type ReadPageProps = {
  params: Promise<{ year: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const DisabledPagesSchema = z.array(z.string()).catch([])

// The story's skeleton sits in `[year]/(story)/`, so this route has no second
// Suspense boundary and NO_SCRIPT_STREAM shows the whole article without JavaScript.

/** "{server name} Rewind {year}, article", absolute: the root template would add the server name again. */
export async function generateMetadata({ params }: ReadPageProps): Promise<Metadata> {
  const parsed = yearParamSchema.safeParse((await params).year)
  const robots = { index: false }
  return parsed.success ? { title: { absolute: `${await rewindName(parsed.data)}, article` }, robots } : { robots }
}

/**
 * Article mode (P5.12, RWV-09, UI-09): the member's v3 issue as one semantic
 * document, with no client component on the page, for small screens, large
 * text, assistive technology and print. A stored v1 or v2 year renders the
 * same archive article as the story route (P7.13); any other year goes to
 * the story route, which shows its status panel.
 */
export default async function RewindArticlePage({ params, searchParams }: ReadPageProps) {
  const session = await getSession()
  if (!session) redirect("/")

  const parsedYear = yearParamSchema.safeParse((await params).year)
  if (!parsedYear.success) notFound()
  const year = parsedYear.data
  const query = await searchParams
  const { from } = query
  const cut: Cut = query.cut === "full" ? "full" : "pocket"
  const returnTo = safeReturnPath(typeof from === "string" ? from : null)
  const navigation = new URLSearchParams()
  if (returnTo !== "/") navigation.set("from", returnTo)
  if (cut === "full") navigation.set("cut", "full")
  const storyHref = `/rewind/${year}${navigation.size ? `?${navigation}` : ""}` as Route

  const view = await loadRewindYearView({ userId: session.user.id, isAdmin: session.user.isAdmin }, year)
  if (view.kind === "legacy") {
    const [brand, settings, years] = await Promise.all([serverName(), getAppSettings(), listCompletedRewindYears(session.user.id)])
    return (
      <>
        <noscript>
          <style>{NO_SCRIPT_STREAM}</style>
        </noscript>
        <ArchiveArticle
          legacy={view.data}
          year={year}
          brand={brand}
          locale={settings.locale}
          actions={<ArchiveActions year={year} years={years} returnTo={returnTo} />}
        />
      </>
    )
  }
  if (view.kind !== "issue") redirect(storyHref)

  const { data } = view
  const [settings, brand, config] = await Promise.all([
    getAppSettings(),
    serverName(),
    prisma.config.findUnique({ where: { id: "config" }, select: { rewindDisabledPages: true } }),
  ])
  const pages = selectedCut(data, cut, {
    archetype: data.archetype?.id ?? null,
    disabledPages: DisabledPagesSchema.parse(config?.rewindDisabledPages ?? []),
  })
  const sections = articleSections(pages, data.facts, {
    year: data.year,
    userId: session.user.id,
    locale: settings.locale,
    serverName: brand,
    edition: data.edition,
    cut: data.edition === "pocket" ? "pocket" : cut,
    pages,
    copy: data.copy,
    metrics: pageMetrics,
  })
  const volume = volumeLine(data.facts)
  navigation.set("cut", cut === "full" ? "pocket" : "full")
  const otherCutHref = `/rewind/${year}/read?${navigation}`

  return (
    <>
      <noscript>
        <style>{NO_SCRIPT_STREAM}</style>
      </noscript>
      <ArticleDocument
        title={`The ${data.year} issue`}
        masthead={[plain(volume ? `${brand}, ${volume}` : brand), copyText(windowLine(), data.facts)]}
        sections={sections}
        actions={
          <>
            {data.edition === "full" && (
              <a href={otherCutHref} data-testid="rewind-article-cut" className="font-display font-semibold underline underline-offset-4">
                {cut === "pocket" ? "Read the full issue" : "Read the highlights"}
              </a>
            )}
            <a href={storyHref} className="font-display font-semibold underline underline-offset-4" data-testid="rewind-article-story">
              Play the story
            </a>
            <a href={returnTo} className="font-display font-semibold underline underline-offset-4" data-testid="rewind-article-close">
              Close
            </a>
          </>
        }
      />
    </>
  )
}
