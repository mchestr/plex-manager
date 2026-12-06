import { colophon } from "@/lib/rewind/pages/back-cover"
import type { BackCoverData } from "@/lib/rewind/pages/back-cover.schema"
import { registry } from "@/lib/rewind/registry"
import { copyLocals, headline } from "@/lib/wrapped/copy/templates"

import { IssueFooter, BackCoverShare } from "./back-cover-actions"
import { CopyText } from "./copy-text"
import type { PageProps } from "./issue-context"
import { tight, u, ut } from "./units"

/** Finishes an issue whose saved poster is unavailable. */
export function BackCoverPage({ issue }: PageProps<BackCoverData>) {
  const { facts } = issue
  const source = { ...facts, ...copyLocals({ year: issue.year }) }
  const signOff = issue.copy?.signOff

  return (
    <div className="flex h-full flex-col font-text" style={{ padding: `${u(4)} ${u(16)} 0` }} data-testid="rewind-page-back-cover">
      <h2 tabIndex={-1} className="font-lead outline-none" style={{ fontSize: u(42), lineHeight: 1.02, letterSpacing: "-0.01em" }}>
        <CopyText text={headline("back-cover", facts)} source={source} />
      </h2>
      {signOff && (
        <p style={{ fontSize: u(17), lineHeight: 1.3, marginTop: tight(8) }} data-testid="rewind-sign-off">
          <CopyText text={signOff} source={facts} />
        </p>
      )}
      <div style={{ marginTop: tight(12) }}>
        <BackCoverShare />
      </div>
      <p className="text-center italic" style={{ fontSize: ut(13.5), lineHeight: 1.3, marginTop: tight(10) }}>
        {colophon(facts, issue)}
      </p>
      <div className="mt-auto">
        <IssueFooter pages={issue.pages.map((page) => ({ folio: page.folio, name: registry[page.type].name }))} returnTo={issue.returnTo} />
      </div>
    </div>
  )
}
