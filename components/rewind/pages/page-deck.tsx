import type { CSSProperties } from "react"

import type { DeckKey } from "@/lib/rewind/pages/deck"
import { addsFact } from "@/lib/wrapped/copy/render-copy"

import { CopyText } from "./copy-text"
import { deckText, type IssueContext } from "./issue-context"

export function PageDeck({ issue, slot, printed, style }: { issue: IssueContext; slot: DeckKey; printed?: readonly string[]; style: CSSProperties }) {
  const text = deckText(issue, slot)
  if (!addsFact(text, printed)) return null
  return <p style={style}><CopyText text={text} source={issue.facts} /></p>
}
