import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { SheetData } from '../api'
import { useAppSelector } from '../ducks/hooks'
import { selectTagVocabularies } from '../ducks/tags'
import { useReferenceLookups } from './use-reference-lookups'
import { getVisibleRows } from './sheet-view'
import {
  buildSearchDocuments,
  createCellTextResolver,
  createWordMatchEngine,
  tokenizeQuery,
  type SearchEngineFactory,
} from './sheet-search'

export interface SheetSearch {
  query: string
  setQuery: (query: string) => void
  /** Matching sheet row indices, or null when there is no active search. */
  matchingRowIndices: ReadonlySet<number> | null
  matchCount: number
  /** Number of rows the table shows without a search. */
  totalCount: number
}

function sameMembers(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  if (a.size !== b.size) return false
  for (const value of a) if (!b.has(value)) return false
  return true
}

/**
 * Live search over one sheet. The query resets when `resetKey` changes (e.g.
 * another file or tab), but survives the sheet being reloaded after an edit.
 */
export function useSheetSearch(
  sheet: SheetData | null,
  resetKey: string,
  engineFactory: SearchEngineFactory = createWordMatchEngine,
): SheetSearch {
  const { lookups } = useReferenceLookups()
  const tagVocabularies = useAppSelector(selectTagVocabularies)

  // Keying the stored query by resetKey resets it in the same render as the
  // tab switch, so the new tab never renders with the old query.
  const [stored, setStored] = useState({ key: resetKey, query: '' })
  const query = stored.key === resetKey ? stored.query : ''
  const setQuery = useCallback(
    (next: string) => setStored({ key: resetKey, query: next }),
    [resetKey],
  )

  // Typing stays responsive; the table catches up at lower priority.
  const deferredQuery = useDeferredValue(query)
  const isActive = tokenizeQuery(deferredQuery).length > 0

  const resolveCellText = useMemo(
    () => createCellTextResolver(lookups, tagVocabularies),
    [lookups, tagVocabularies],
  )

  // Nothing is indexed until the user actually searches.
  const engine = useMemo(
    () =>
      isActive && sheet
        ? engineFactory(buildSearchDocuments(sheet, resolveCellText))
        : null,
    [isActive, sheet, resolveCellText, engineFactory],
  )

  const nextMatches = useMemo(
    () => (engine ? new Set(engine.search(deferredQuery)) : null),
    [engine, deferredQuery],
  )

  // Keep the same Set instance while the matches are unchanged (e.g. a sheet
  // reload after an edit), so the table doesn't treat it as a new filter.
  const previousMatchesRef = useRef<ReadonlySet<number> | null>(null)
  const previous = previousMatchesRef.current
  const matchingRowIndices =
    previous && nextMatches && sameMembers(previous, nextMatches)
      ? previous
      : nextMatches
  useEffect(() => {
    previousMatchesRef.current = matchingRowIndices
  }, [matchingRowIndices])

  const totalCount = useMemo(
    () => (sheet ? getVisibleRows(sheet).length : 0),
    [sheet],
  )

  return {
    query,
    setQuery,
    matchingRowIndices,
    matchCount: matchingRowIndices?.size ?? totalCount,
    totalCount,
  }
}
