"use client"

import { useCallback, useState, useSyncExternalStore } from "react"

import type { Cut } from "@/lib/rewind/editions"

/** The session key a cut is kept under, so a reload resumes the same cut (FR-4). */
const cutKey = (year: number) => `rewind:cut:${year}`

const listeners = new Set<() => void>()
/** What this tab chose when storage refused the write. */
const unsaved = new Map<number, Cut>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readCut(year: number): Cut {
  const chosen = unsaved.get(year)
  if (chosen) return chosen
  try {
    return window.sessionStorage.getItem(cutKey(year)) === "full" ? "full" : "pocket"
  } catch {
    return "pocket"
  }
}

function writeCut(year: number, cut: Cut) {
  try {
    window.sessionStorage.setItem(cutKey(year), cut)
    unsaved.delete(year)
  } catch {
    unsaved.set(year, cut)
  }
  for (const listener of listeners) listener()
}

/**
 * The cut the member chose on the cover, kept in `sessionStorage` under
 * `rewind:cut:<year>`. The server render and hydration read `pocket`.
 */
export function useStoryCut(year: number, initialCut?: Cut): [Cut, (cut: Cut) => void] {
  // A direct article-to-story link carries its cut across the server render.
  const [linkedCut, setLinkedCut] = useState(initialCut)
  const cut = useSyncExternalStore(
    subscribe,
    () => readCut(year),
    () => "pocket" as const
  )
  const choose = useCallback((next: Cut) => {
    setLinkedCut(undefined)
    writeCut(year, next)
  }, [year])
  return [linkedCut ?? cut, choose]
}
