/**
 * 01 Cover (design 4.3): always present. Its data is the soundtrack's daily
 * minutes. The masthead and data window read facts at render.
 *
 * @module lib/rewind/pages/cover
 */

import { heading, paragraph, plain, type ArticleBlock } from "@/lib/rewind/article/blocks"
import type { PageDefinition } from "@/lib/rewind/registry"
import { copyLocals, headline } from "@/lib/wrapped/copy/templates"

import { DAYS_PLAYED } from "./calendar"
import { CoverDataSchema, type CoverData } from "./cover.schema"
import { has, issueYear, shown } from "./facts"

export const coverPage: PageDefinition<CoverData> = {
  select: (_facts, { stats }) => ({ minutes: stats.calendar.minutes.map((day) => day.minutes) }),
  schema: CoverDataSchema,
  srSummary: (data, facts) => {
    const days = has(facts, "days.active") ? shown(facts, "days.active") : "0"
    return `The soundtrack of ${issueYear(facts)}: one line for each day, ${days} of ${data.minutes.length} days with something played.`
  },
  // The soundtrack's one number, days played, is the calendar page's; without that page the cover states it.
  article: (_data, facts, ctx) => {
    const source = { ...facts, ...copyLocals({ year: ctx.year }) }
    const pocket: ArticleBlock[] = ctx.edition === "pocket" ? [{ kind: "paragraph", text: plain("The pocket edition") }] : []
    const days = !ctx.pages.some((page) => page.type === "calendar") && has(facts, "days.active") ? [paragraph(DAYS_PLAYED, facts)] : []
    return [heading(headline("cover", facts), source), ...pocket, ...days]
  },
  share: { facts: ["member.volume", "member.serial", "window.through", "window.finalCut"] },
}
