import type { SheetData } from '../api'
import {
  getControlledVocabularyForField,
  getTagVocabularyKeyFromField,
} from '../config/field-vocabularies'
import {
  normalizeReferenceId,
  type ReferenceEntity,
} from '../components/ReferenceCell'
import type { TagVocabulary } from '../ducks/tags'
import {
  getVisibleColumnIndices,
  getVisibleRows,
  parseReferenceIds,
} from './sheet-view'

// Client-side search over one sheet. Matching is behind the SearchEngine
// interface so the word matcher can be swapped (e.g. for Fuse.js) later.

export interface SearchDocument {
  /** Index into sheet.rows. */
  rowIndex: number
  /** All searchable, human-readable text for the row. */
  text: string
}

export interface SearchEngine {
  /** Returns the rowIndex of every matching document, in document order. */
  search(query: string): number[]
}

export type SearchEngineFactory = (documents: SearchDocument[]) => SearchEngine

/** Returns the human-readable text for one cell (labels, never raw @ids). */
export type CellTextResolver = (
  headerName: string,
  rawValue: string,
) => string[]

/** Lowercases and strips accents, so "Éva" matches "eva". */
export function normalizeSearchText(text: string): string {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function tokenizeQuery(query: string): string[] {
  return normalizeSearchText(query).split(/\s+/).filter(Boolean)
}

// Reference columns resolve to the names the table shows on its chips; tag
// columns resolve to term names. Missing references contribute nothing.
// Columns whose vocabulary isn't loaded fall back to the raw text shown.
export function createCellTextResolver(
  referenceLookups: Record<string, Map<string, ReferenceEntity>>,
  tagVocabularies: TagVocabulary[],
): CellTextResolver {
  const tagNamesByKey = new Map<string, Map<string, string>>()
  for (const vocabulary of tagVocabularies) {
    const names = new Map<string, string>()
    for (const [id, term] of Object.entries(vocabulary.terms)) {
      names.set(normalizeReferenceId(id), String(term.name ?? ''))
    }
    tagNamesByKey.set(vocabulary.key, names)
  }

  return (headerName, rawValue) => {
    const raw = String(rawValue ?? '').trim()
    if (!raw) return []

    const vocab = getControlledVocabularyForField(headerName)
    if (vocab === 'Tags') {
      const key = getTagVocabularyKeyFromField(headerName)
      const names = key ? tagNamesByKey.get(key) : undefined
      if (!names) return [raw]
      return parseReferenceIds(headerName, raw)
        .map((id) => names.get(normalizeReferenceId(id)) ?? '')
        .filter(Boolean)
    }

    const entities = vocab ? referenceLookups[vocab] : undefined
    if (!entities) return [raw]
    return parseReferenceIds(headerName, raw)
      .map((id) => entities.get(normalizeReferenceId(id)))
      .filter((entity): entity is ReferenceEntity => Boolean(entity))
      .map((entity) => entity.name.trim() || entity.id.replace(/^#/, ''))
  }
}

export function buildSearchDocuments(
  sheet: SheetData,
  resolveCellText: CellTextResolver,
): SearchDocument[] {
  const columnIndices = getVisibleColumnIndices(sheet.headers)
  return getVisibleRows(sheet).map(({ row, rowIndex }) => ({
    rowIndex,
    // Newlines keep a single query word from matching across two cells.
    text: columnIndices
      .flatMap((i) => resolveCellText(sheet.headers[i] ?? '', row[i] ?? ''))
      .join('\n'),
  }))
}

/** Every query word must appear somewhere in the row (case/accent-insensitive). */
export const createWordMatchEngine: SearchEngineFactory = (documents) => {
  const normalized = documents.map((doc) => ({
    rowIndex: doc.rowIndex,
    text: normalizeSearchText(doc.text),
  }))
  return {
    search(query) {
      const words = tokenizeQuery(query)
      return normalized
        .filter((doc) => words.every((word) => doc.text.includes(word)))
        .map((doc) => doc.rowIndex)
    },
  }
}
