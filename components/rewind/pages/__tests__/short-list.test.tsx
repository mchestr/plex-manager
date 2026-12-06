import { render, screen, within } from "@testing-library/react"

import { ShortListPage } from "@/components/rewind/pages/short-list"
import { PlayerProvider } from "@/components/rewind/stage/player-context"
import { PortalContainerProvider } from "@/components/ui/portal-container"
import { fixtureIssue, issueContext, type FixtureIssue } from "@/lib/rewind/__tests__/helpers/fixture-issue"
import { shortListFact, storedFavorites } from "@/lib/rewind/pages/short-list"
import type { ShortListData } from "@/lib/rewind/pages/short-list.schema"
import { registry } from "@/lib/rewind/registry"

jest.mock("server-only", () => ({}))

let light: FixtureIssue
let heavy: FixtureIssue

beforeAll(async () => {
  light = await fixtureIssue("light")
  heavy = await fixtureIssue("heavy")
})

const dataOf = (issue: FixtureIssue) => registry["short-list"].select(issue.facts, { edition: "pocket", archetype: null, disabledPages: [], stats: issue.stats })!

function renderList(issue: FixtureIssue, edition: "pocket" | "full" = "pocket") {
  const data = dataOf(issue)
  render(
    <div data-theme="rewind">
      <PortalContainerProvider popupProps={{ "data-field": "paper" }}>
        <PlayerProvider value={jest.fn()}>
          <ShortListPage data={data} issue={issueContext(issue, { edition })} />
        </PlayerProvider>
      </PortalContainerProvider>
    </div>
  )
  return data
}

const titleOf = (issue: FixtureIssue, data: ShortListData, i: number) => issue.facts[shortListFact(data.rows[i], "title")]!.display

describe("Short list (pocket edition)", () => {
  it.each(["light", "heavy"])("gives each category its own winner in the %s issue", (id) => {
    const issue = id === "light" ? light : heavy
    const data = renderList(issue)
    expect(data.rows.map((row) => row.rank)).toEqual([1, 1])
    for (const [i, label] of ["Top show", "Top film"].entries()) {
      const region = within(screen.getByRole("region", { name: label }))
      expect(region.getByRole("heading")).toHaveTextContent(titleOf(issue, data, i))
      expect(region.getByText(issue.facts[shortListFact(data.rows[i], "minutes")]!.display, { normalizer: (s) => s })).toBeInTheDocument()
    }
  })

  it("recovers the winning film from an older pocket issue whose stored rows were all shows", () => {
    const [series, film] = dataOf(heavy).rows
    const pages = [
      { type: "short-list" as const, data: { rows: [series] } },
      { type: "back-cover" as const, data: { minutes: [1], keys: { series: [series.key], film: film.key } } },
    ]
    expect(storedFavorites(pages, heavy.facts)).toEqual({ rows: [series, film] })
    expect(storedFavorites(pages.slice(0, 1), heavy.facts)).toEqual({ rows: [series] })
  })

  it("summarises the list deterministically", () => {
    expect([light, heavy].map((issue) => registry["short-list"].srSummary(dataOf(issue), issue.facts))).toMatchSnapshot()
  })
})
