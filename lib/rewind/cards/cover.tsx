/**
 * 01 Cover card: the first card (design 6.4). The page's card headline as a
 * nameplate, the year's soundtrack (48 weekly bars unless the member chose
 * daily detail) and the data window. Everything it prints comes from the
 * projected page; a headline the card fonts cannot set prints in Noto.
 *
 * @module lib/rewind/cards/cover
 */

import type { ReactElement } from "react"

import type { CardInput } from "@/lib/wrapped/data/share-safe"

import { cardInk, Frame } from "./frame"
import { SoundtrackStrip } from "./parts"
import { CARD_MEASURE, fitNameplate, Nameplate } from "./type"

export function CoverCard(input: CardInput): ReactElement {
  const { page } = input
  const ink = cardInk(input)
  const og = input.size === "og"
  const measure = og ? 1080 : CARD_MEASURE
  const headline = fitNameplate(page.headline, measure, og ? 96 : 150, og ? 2 : 4)
  const stripHeight = og ? 120 : 220

  return (
    <Frame input={input}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: og ? 0 : 80 }}>
        <Nameplate fit={headline} />
      </div>
      {page.soundtrack ? (
        <div style={{ display: "flex", flexDirection: "column", marginTop: og ? 36 : 120 }}>
          <SoundtrackStrip input={input} ink={ink} width={measure} height={stripHeight} />
        </div>
      ) : null}
    </Frame>
  )
}
