"use client"

import { usePlayerSend } from "@/components/rewind/stage/player-context"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { ARTBOARD_PILL, stackGap, ut } from "./units"

const label = { fontSize: ut(14), lineHeight: 1.2 }

export interface Cut {
  label: string
  /** "10 pages, about 2 min 20 s". */
  meta: string
}

/** Start the short story or explicitly choose the full issue. */
export function CoverCuts({ full, pocket }: { full: Cut | null; pocket: Cut }) {
  const send = usePlayerSend()
  const choose = (cut: "full" | "pocket") => () => send({ type: "CHOOSE_CUT", cut })
  // Where the 12 px text floor outgrows the pill (below the 0.8 scale floor), the running time wraps under the label
  const row = cn(ARTBOARD_PILL, "h-auto min-h-[calc(var(--u)*44px)] w-full flex-wrap justify-between gap-x-[calc(var(--u)*12px)] gap-y-0 py-[calc(var(--u)*4px)]")

  return (
    <div className="flex flex-col" style={{ gap: stackGap(8) }} data-rw-interactive>
      <Button variant="ink" size="pill" className={row} style={label} data-testid="rewind-cut-pocket" onClick={choose("pocket")}>
        <span className="font-bold">{pocket.label}</span>
        <span className="font-medium tabular-nums">{pocket.meta}</span>
      </Button>
      {full && (
        <Button variant="ink-outline" size="pill" className={row} style={label} data-testid="rewind-cut-full" onClick={choose("full")}>
          <span className="font-bold">{full.label}</span>
          <span className="font-medium tabular-nums">{full.meta}</span>
        </Button>
      )}
    </div>
  )
}
