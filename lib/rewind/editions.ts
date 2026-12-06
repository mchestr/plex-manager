/**
 * The member story opens with the Pocket edition. Both cuts are assembled from
 * stored pages so previously published issues can use the same reading order.
 * A lead change earns a race page. The poster closes either cut, with the
 * back cover available when the poster cannot be shown.
 *
 * @module lib/rewind/editions
 */

import type { RewindPageType } from "@/lib/rewind/registry"
import { num } from "@/lib/rewind/pages/facts"
import { standoutRecord } from "@/lib/rewind/pages/records"
import { storedFavorites } from "@/lib/rewind/pages/short-list"
import { numberPages, validatePagesOnRead, type Numbering, type StoredPage } from "@/lib/rewind/select-pages"
import type { RewindFactsV3 } from "@/lib/wrapped/facts/catalogue"

export type Cut = "full" | "pocket"

/** A streak of this many days puts the calendar in the pocket edition. */
const HABIT_STREAK_DAYS = 3

/**
 * The pocket edition's habit page: see the module's habit rule. `available`
 * says which of the two the issue holds (the clock only when its own rule
 * held; the calendar is always kept unless disabled).
 *
 * @internal Exported for the tests.
 *
 * @example
 * ```ts
 * habitPage(facts, (type) => type === "clock") // "clock" with a 2-day streak
 * ```
 */
export function habitPage(facts: RewindFactsV3, available: (type: "clock" | "calendar") => boolean): "clock" | "calendar" | null {
  if (num(facts, "streak.longest.days") >= HABIT_STREAK_DAYS && available("calendar")) return "calendar"
  if (available("clock")) return "clock"
  return available("calendar") ? "calendar" : null
}

/** The pocket edition's page types in order, from what the issue holds. */
export function pocketTypes(facts: RewindFactsV3, available: (type: RewindPageType) => boolean, shortList: boolean, records: unknown): RewindPageType[] {
  const habit = habitPage(facts, available)
  const standout = available("race") && num(facts, "race.leadChanges") > 0 ? "race" : standoutRecord(records, facts) ? "records" : null
  const types: Array<RewindPageType | null> = ["cover", "number", shortList ? "short-list" : null, habit, standout, "centrefold", "back-cover"]
  return types.filter((type): type is RewindPageType => type !== null && (type === "short-list" || available(type)))
}

interface StoredIssue {
  edition: "full" | "pocket" | "postcard"
  pages: readonly StoredPage[]
  facts: RewindFactsV3
}

/** Assemble the chosen read from the usable pages, keeping one ending. */
export function pagesForCut(rewind: StoredIssue, cut: Cut): StoredPage[] {
  const { pages, facts } = rewind
  if (rewind.edition === "postcard") return [...pages]
  const stored = new Map(pages.map((page) => [page.type, page]))
  const ending = stored.get("centrefold") ?? stored.get("back-cover")

  if (cut === "full" && rewind.edition === "full") {
    const body = pages.filter(({ type }) =>
      type !== "centrefold" && type !== "back-cover" && type !== "guess" && (type !== "race" || num(facts, "race.leadChanges") > 0)
    )
    return ending ? [...body, ending] : body
  }

  const favorites = storedFavorites(pages, facts)
  if (favorites) stored.set("short-list", { type: "short-list", data: favorites })
  return pocketTypes(facts, (type) => stored.has(type), favorites !== null, stored.get("records")?.data)
    .filter((type) => (type !== "centrefold" && type !== "back-cover") || type === ending?.type)
    .map((type) => stored.get(type)!)
}

/** Validate before choosing the habit and ending so a disabled or malformed page can fall back. */
export function selectedCut(rewind: StoredIssue, cut: Cut, numbering: Numbering) {
  const pages = validatePagesOnRead(rewind.pages, numbering)
  return numberPages(pagesForCut({ ...rewind, pages }, cut), numbering)
}
