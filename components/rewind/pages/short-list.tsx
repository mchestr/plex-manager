import { issueTone } from "@/components/rewind/media/issue-tone"
import { RewindPoster } from "@/components/rewind/media/poster"
import { shown } from "@/lib/rewind/pages/facts"
import { favoriteLabel, shortListFact } from "@/lib/rewind/pages/short-list"
import type { ShortListData } from "@/lib/rewind/pages/short-list.schema"
import { ledEveryMonth } from "@/lib/rewind/pages/top-shows"
import { fitLines } from "@/lib/rewind/typeset/fit-lines"
import { pageMetrics } from "@/lib/rewind/typeset/metrics"
import { FAVORITES_HEADING } from "@/lib/wrapped/copy/templates"

import { FittedLines } from "./fitted-lines"
import { SentenceHeadline } from "./headline"
import type { PageProps } from "./issue-context"
import { axes, tight, u, ut } from "./units"

export function ShortListPage({ data, issue }: PageProps<ShortListData>) {
  const tone = issueTone(issue, "short-list")
  return (
    <div className="flex h-full flex-col font-text" style={{ padding: `${u(4)} ${u(16)}` }} data-testid="rewind-page-short-list">
      <SentenceHeadline text={FAVORITES_HEADING} />
      {data.rows.map((row, index) => {
        const title = shown(issue.facts, shortListFact(row, "title"))
        const fit = fitLines(title, { role: "nameplate", metrics: pageMetrics, weight: 900, measure: 250, maxLines: 3, sizeMin: 22, sizeMax: 48, widths: [62] })
        return (
          <section key={row.key} aria-label={favoriteLabel(row)} className="flex items-center border-t-[1.5px] border-current" style={{ gap: u(16), paddingTop: tight(16), marginTop: tight(16) }}>
            <RewindPoster titleKey={row.key} title={title} width={88} colour="full" tone={tone} priority={index === 0} />
            <div className="min-w-0">
              <p className="font-display" style={{ fontSize: ut(14), fontVariationSettings: axes(100, 650) }}>{favoriteLabel(row)}</p>
              <h3 style={{ margin: `${tight(5)} 0` }}><FittedLines fit={fit} weight={900} /></h3>
              <p className="font-display tabular-nums" style={{ fontSize: u(24), fontVariationSettings: axes(75, 700) }}>
                {shown(issue.facts, shortListFact(row, "minutes"))}
              </p>
              {row.key.startsWith("series:") && ledEveryMonth(issue.facts) && (
                <p className="italic" style={{ marginTop: tight(5), fontSize: ut(15) }}>Led every month.</p>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
