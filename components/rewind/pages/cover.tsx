import { ViewTransition } from "react"

import { RewindFigure } from "@/components/rewind/a11y/figure"
import { formatCount, formatRunningTime } from "@/lib/rewind/format"
import { volumeLine } from "@/lib/rewind/pages/facts"
import { coverPage } from "@/lib/rewind/pages/cover"
import type { CoverData } from "@/lib/rewind/pages/cover.schema"
import { issueDurationMs, POCKET_ESTIMATE } from "@/lib/rewind/registry"
import { fitLines } from "@/lib/rewind/typeset/fit-lines"
import { pageMetrics } from "@/lib/rewind/typeset/metrics"
import { copyLocals, headline, windowLine } from "@/lib/wrapped/copy/templates"

import { CopyText } from "./copy-text"
import { CoverCuts, type Cut } from "./cover-cuts"
import { FittedLines } from "./fitted-lines"
import type { PageProps } from "./issue-context"
import { SoundtrackStrip } from "./soundtrack-strip"
import { axes, MEASURE, u, ut } from "./units"

const rule = "border-current border-b-[1.5px]"
/** The soundtrack's full height and its month initials' row, in logical px. */
const STRIP_H = 150
const MONTHS_H = 18

function cut(label: string, pages: number, ms: number, locale: string): Cut {
  return { label, meta: `${formatCount(pages, { one: "page", other: "pages" }, { locale })}, about ${formatRunningTime(ms)}` }
}

/**
 * 01 Cover (design 4.3, `slide-01-cover.png`): the masthead with the server
 * and "Vol. 4, No. K7Q4", the "Rewind" nameplate, the issue and its data
 * window, the soundtrack, the headline and the cut choice. When the column runs out of height
 * (the cut buttons keep 44 px hit areas and small text its 12 px floor),
 * the soundtrack gives way from its 150 px.
 *
 * The full-bleed field layer is named `rewind-field`: the home RewindCard's
 * strip morphs into it, and back on Done (Rewind 4.4). It animates only as
 * that shared pair (`default="none"`), so page turns, which run in
 * transitions too, never start a view transition.
 */
export function CoverPage({ data, issue }: PageProps<CoverData>) {
  const { facts, locale } = issue
  const source = { ...facts, ...copyLocals({ year: issue.year }) }
  const nameplate = fitLines("Rewind", { role: "nameplate", metrics: pageMetrics, weight: 900, measure: MEASURE, maxLines: 1, sizeMin: 34, sizeMax: 120, widths: [100] })
  const volume = volumeLine(facts)
  const pocketMember = issue.edition === "pocket"
  const fullTypes = issue.cuts ? issue.cuts.full : issue.pages.map((p) => p.type)
  const pocketTypes = issue.cuts?.pocket ?? POCKET_ESTIMATE
  const full = pocketMember || !fullTypes ? null : cut("Full issue", fullTypes.length, issueDurationMs(fullTypes), locale)
  const pocket = cut("Start Rewind", pocketTypes.length, issueDurationMs(pocketTypes), locale)

  return (
    <div className="flex h-full flex-col font-text" style={{ padding: `${u(4)} ${u(16)} ${u(16)}` }} data-testid="rewind-page-cover">
      <ViewTransition name="rewind-field" default="none" share="auto">
        <div aria-hidden="true" data-testid="rewind-cover-field" className="pointer-events-none fixed inset-0 -z-1 bg-background" />
      </ViewTransition>
      <div className={`flex items-baseline justify-between font-display ${rule}`} style={{ fontSize: u(15), lineHeight: 1.2, fontVariationSettings: axes(100, 650), paddingBottom: u(7) }}>
        <span>{issue.serverName}</span>
        {volume && <span className="tabular-nums">{volume}</span>}
      </div>
      <p className="rw-stretch" style={{ marginTop: u(10) }}>
        <FittedLines fit={nameplate} weight={900} />
      </p>
      {pocketMember && (
        <p className="font-text italic" style={{ fontSize: u(17), marginTop: u(4) }} data-testid="rewind-pocket-note">
          The pocket edition
        </p>
      )}
      <div className="flex justify-between border-t-[1.5px] border-current font-display" style={{ marginTop: u(10), paddingTop: u(7), fontSize: ut(13), lineHeight: 1.2, fontVariationSettings: axes(100, 600) }}>
        <span>The {issue.year} issue</span>
        <span data-testid="rewind-cover-window">
          <CopyText text={windowLine()} source={source} />
        </span>
      </div>
      {/* The strip is the column's one part that gives way, so the cut choice stays inside the artboard (design 4.7) */}
      <RewindFigure summary={coverPage.srSummary(data, facts)} className="mt-[calc(var(--u)*18px)] flex min-h-0 flex-col" style={{ flexBasis: u(STRIP_H + MONTHS_H) }}>
        <SoundtrackStrip minutes={data.minutes} from={String(facts["window.from"]?.value)} locale={locale} width={MEASURE} height={STRIP_H} months fit />
      </RewindFigure>
      <h2 tabIndex={-1} className="font-lead outline-none" style={{ fontSize: u(36), lineHeight: 1.02, marginTop: u(14), letterSpacing: "-0.01em" }}>
        <CopyText text={headline("cover", facts)} source={source} />
      </h2>
      <div className="mt-auto font-display" style={{ paddingTop: u(12) }}>
        <CoverCuts full={full} pocket={pocket} />
      </div>
    </div>
  )
}
