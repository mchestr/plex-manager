import { fixtureIssue, type FixtureIssue } from "@/lib/rewind/__tests__/helpers/fixture-issue"
import { habitPage, pagesForCut, selectedCut } from "@/lib/rewind/editions"
import { registry } from "@/lib/rewind/registry"
import type { RewindFactsV3 } from "@/lib/wrapped/facts/catalogue"
import { selectIssuePages, type Edition } from "@/lib/wrapped/pipeline/edition"

jest.mock("server-only", () => ({}))

let heavy: FixtureIssue
let light: FixtureIssue

beforeAll(async () => {
  heavy = await fixtureIssue("heavy")
  light = await fixtureIssue("light")
})

/** The issue as P5.9 stores it in `RewindDataV3.pages`. */
function stored(issue: FixtureIssue, edition: Edition) {
  const pages = selectIssuePages(edition, issue.facts, { userId: "u1", stats: issue.stats, archetype: issue.archetype?.id ?? null, disabledPages: [] })
  return { edition, pages, facts: issue.facts }
}

const numbering = (issue: FixtureIssue) => ({ archetype: issue.archetype?.id ?? null, disabledPages: [] })

describe("pagesForCut", () => {
  it("gives the light fixture's pocket edition five pages ending on the poster", () => {
    expect(light.edition).toBe("pocket")
    const rewind = stored(light, "pocket")
    const pages = selectedCut(rewind, "pocket", numbering(light))
    expect(pages.map((p) => p.type)).toEqual(["cover", "number", "short-list", "calendar", "centrefold"])
    expect(pages.map((p) => p.folio)).toEqual([1, 2, 3, 4, 5])
    // A pocket member's stored issue is already the pocket cut
    expect(pagesForCut(rewind, "full").map((p) => p.type)).toEqual(pages.map((p) => p.type))
  })

  it("cuts a full issue to six pages that keep its pages' data", () => {
    const rewind = stored(heavy, "full")
    const pocket = selectedCut(rewind, "pocket", numbering(heavy))
    expect(pocket.map((p) => p.type)).toEqual(["cover", "number", "short-list", "calendar", "race", "centrefold"])
    expect(pocket.map((p) => p.folio)).toEqual([1, 2, 3, 4, 5, 6])
    for (const page of pocket.filter((p) => p.type !== "short-list")) {
      expect(page.data).toEqual(rewind.pages.find((p) => p.type === page.type)!.data)
    }
    // Short list is derived from the stored lists exactly as the pipeline would store it
    expect(pocket[2].data).toEqual(stored(heavy, "pocket").pages.find((p) => p.type === "short-list")!.data)
  })

  it("returns the stored selection for the full cut and the postcard for either cut", () => {
    const full = stored(heavy, "full")
    expect(pagesForCut(full, "full").slice(-2).map((p) => p.type)).toEqual(["next-year", "centrefold"])
    const postcard = stored(light, "postcard")
    expect(postcard.pages.map((p) => p.type)).toEqual(["postcard"])
    expect(pagesForCut(postcard, "pocket")).toEqual(postcard.pages)
  })

  it("gives each favorite its own slot", () => {
    const rewind = stored(heavy, "full")
    const shortList = pagesForCut(rewind, "pocket").find((p) => p.type === "short-list")!.data
    expect(registry["short-list"].schema.parse(shortList).rows.map((r) => [r.key.split(":")[0], r.rank])).toEqual([["series", 1], ["film", 1]])
  })

  it("uses the back cover when the poster is disabled or malformed", () => {
    const rewind = stored(heavy, "full")
    const numbering = { archetype: null, disabledPages: ["centrefold"] }
    expect(selectedCut(rewind, "pocket", numbering).at(-1)?.type).toBe("back-cover")
    const corrupt = rewind.pages.map((p) => p.type === "centrefold" ? { ...p, data: {} } : p)
    expect(selectedCut({ ...rewind, pages: corrupt }, "full", { ...numbering, disabledPages: [] }).at(-1)?.type).toBe("back-cover")
  })

  it("shows the stamped best only at twice the server median, yielding to a race with an overtake", () => {
    const rewind = stored(heavy, "full")
    const pages = rewind.pages.map((p) => p.type === "records" ? { ...p, data: { ...registry.records.schema.parse(p.data), stamp: "day" } } : p)
    const testCut = (median: number, changes: number) => {
      const facts: RewindFactsV3 = { ...rewind.facts,
        "records.mostEpisodesDay": { unit: "count", value: 12, display: "12" },
        "records.mostEpisodesDay.median": { unit: "count", value: median, display: String(median) },
        "race.leadChanges": { unit: "count", value: changes, display: String(changes) },
      }
      return selectedCut({ ...rewind, pages, facts }, "pocket", numbering(heavy)).map((p) => p.type)
    }
    expect(testCut(7, 0)).not.toContain("records")
    expect(testCut(6, 0)).toContain("records")
    expect(testCut(6, 1)).toContain("race")
    expect(testCut(6, 1)).not.toContain("records")
  })
})

describe("habitPage", () => {
  const facts = (days: number): RewindFactsV3 => ({ "streak.longest.days": { value: days, display: `${days} days`, unit: "days" } })
  const both = () => true

  it("takes the calendar with a streak of 3 days or more", () => {
    expect(habitPage(facts(3), both)).toBe("calendar")
  })

  it("takes the clock under a 3-day streak when the clock is eligible", () => {
    expect(habitPage(facts(2), both)).toBe("clock")
  })

  it("falls back to the calendar's active-dates row without the clock", () => {
    expect(habitPage(facts(1), (type) => type === "calendar")).toBe("calendar")
    expect(habitPage(facts(5), (type) => type === "clock")).toBe("clock")
  })
})
