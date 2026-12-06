import { z } from "zod"

import { TitleKeySchema } from "./title-key.schema"

/** New issues store each category winner. Archived lists can contain three ranked titles. */
export const ShortListDataSchema = z.strictObject({
  rows: z
    .array(z.strictObject({ key: TitleKeySchema, rank: z.number().int().min(1).max(5) }))
    .min(1)
    .max(3),
})

export type ShortListData = z.infer<typeof ShortListDataSchema>
export type ShortListRow = ShortListData["rows"][number]
