/** Fallback ending and the original credits card for stored issues. */

import { heading, paragraph } from "@/lib/rewind/article/blocks"
import type { PageDefinition } from "@/lib/rewind/registry"
import { copyLocals, headline } from "@/lib/wrapped/copy/templates"
import type { RewindFactsV3 } from "@/lib/wrapped/facts/catalogue"

import { BackCoverDataSchema, type BackCoverData } from "./back-cover.schema"
import { volumeLine } from "./facts"
import { ratingKeyOf } from "./title-key"

/** "Chester Family Plex Rewind 2026, Vol. 4, No. K7Q4". */
export const colophon = (facts: RewindFactsV3, issue: { serverName: string; year: number }) =>
  [`${issue.serverName} Rewind ${issue.year}`, volumeLine(facts)].filter(Boolean).join(", ")

export const backCoverPage: PageDefinition<BackCoverData> = {
  select: (_facts, { stats }) => ({
    minutes: stats.calendar.minutes.map((day) => day.minutes),
    keys: { series: stats.titles.series.slice(0, 3).map((s) => s.key), film: stats.titles.films[0]?.key ?? null },
  }),
  schema: BackCoverDataSchema,
  srSummary: () => "The end of your Rewind.",
  article: (_data, facts, ctx) => {
    const signOff = ctx.copy?.signOff
    return [
      heading(headline("back-cover", facts), { ...facts, ...copyLocals({ year: ctx.year }) }),
      ...(signOff ? [paragraph(signOff, facts)] : []),
    ]
  },
  share: {
    facts: [
      "time.totalHours",
      "counts.episodes",
      "counts.films",
      "series[1].title",
      "series[2].title",
      "series[3].title",
      "films[1].title",
      "hours.peak",
      "streak.longest.days",
      "standing.percentile",
      "archetype.name",
    ],
    titles: ["series[1].title", "series[2].title", "series[3].title", "films[1].title"],
    art: true,
    titleKeys: ({ keys }) => ({
      ...Object.fromEntries(keys.series.map((key, i) => [`series[${i + 1}].title`, ratingKeyOf(key)])),
      ...(keys.film ? { "films[1].title": ratingKeyOf(keys.film) } : {}),
    }),
  },
}
