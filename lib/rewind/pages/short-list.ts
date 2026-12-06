/** The highest-ranked show and film from the member's own lists. */
import { heading, plain } from "@/lib/rewind/article/blocks"
import type { PageDefinition } from "@/lib/rewind/registry"
import type { StoredPage } from "@/lib/rewind/select-pages"
import { FAVORITES_HEADING } from "@/lib/wrapped/copy/templates"
import type { FactId, RewindFactsV3 } from "@/lib/wrapped/facts/catalogue"

import { BackCoverDataSchema } from "./back-cover.schema"
import { has, shown } from "./facts"
import { ShortListDataSchema, type ShortListData, type ShortListRow } from "./short-list.schema"
import { ratingKeyOf } from "./title-key"
import { ledEveryMonth } from "./top-shows"
import { TopFilmsDataSchema, TopShowsDataSchema } from "./top-lists.schema"

export const shortListFact = (row: ShortListRow, field: string) => `${row.key.startsWith("film:") ? "films" : "series"}[${row.rank}].${field}` as FactId
export const favoriteLabel = (row: ShortListRow) => row.key.startsWith("film:") ? "Top film" : "Top show"

function favorites(series: string | undefined, film: string | undefined, facts: RewindFactsV3): ShortListData | null {
  const rows = [series, film].flatMap((key) => key ? [{ key, rank: 1 }] : [])
    .filter((row) => has(facts, shortListFact(row, "title")))
  return rows.length ? { rows } : null
}

export function storedFavorites(pages: readonly StoredPage[], facts: RewindFactsV3): ShortListData | null {
  const data = (type: StoredPage["type"]) => pages.find((p) => p.type === type)?.data
  const pocket = ShortListDataSchema.safeParse(data("short-list"))
  if (pocket.success) {
    // Older pocket lists ranked both media together. The stored credits also carry each category winner's key.
    const credits = BackCoverDataSchema.safeParse(data("back-cover")).data?.keys
    const winners = pocket.data.rows.filter((row) => row.rank === 1)
    return favorites(
      winners.find((row) => row.key.startsWith("series:"))?.key ?? credits?.series[0],
      winners.find((row) => row.key.startsWith("film:"))?.key ?? credits?.film ?? undefined,
      facts,
    )
  }
  return favorites(
    TopShowsDataSchema.safeParse(data("top-shows")).data?.rows[0]?.key,
    TopFilmsDataSchema.safeParse(data("top-films")).data?.rows[0]?.key,
    facts,
  )
}

export const shortListPage: PageDefinition<ShortListData> = {
  select: (facts, { stats }) => favorites(stats.titles.series[0]?.key, stats.titles.films[0]?.key, facts),
  schema: ShortListDataSchema,
  srSummary: (data, facts) => data.rows.map((row) =>
    `${favoriteLabel(row)}: ${shown(facts, shortListFact(row, "title"))}, ${shown(facts, shortListFact(row, "minutes"))}.`
  ).join(" "),
  article: (data, facts) => [
    heading(FAVORITES_HEADING, facts),
    {
      kind: "definitionList",
      entries: data.rows.map((row) => ({
        term: favoriteLabel(row),
        detail: plain([
          `${shown(facts, shortListFact(row, "title"))}, ${shown(facts, shortListFact(row, "minutes"))}`,
          row.key.startsWith("series:") && ledEveryMonth(facts) ? "Led every month." : "",
        ].filter(Boolean).join(". ")),
      })),
    },
  ],
  // The Short list card (P7.6) prints its own rows: each title with its minutes.
  share: {
    facts: (["series", "films"] as const).flatMap((list) => [1, 2, 3, 4, 5].flatMap((n) => [`${list}[${n}].title`, `${list}[${n}].minutes`] as FactId[])),
    titles: (["series", "films"] as const).flatMap((list) => [1, 2, 3, 4, 5].map((n) => `${list}[${n}].title` as FactId)),
    art: true,
    titleKeys: ({ rows }) => Object.fromEntries(rows.map((row) => [shortListFact(row, "title"), ratingKeyOf(row.key)])),
    pick: ({ rows }) => rows.flatMap((row) => [shortListFact(row, "title"), shortListFact(row, "minutes")]),
  },
}
