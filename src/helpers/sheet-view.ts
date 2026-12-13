import type { SheetData } from '../api'
import { isMultiSelectField } from '../config/field-vocabularies'
import { isHiddenTableColumn } from '../config/table-column-layout'

// Shared rules for which rows and columns the collection table shows, so the
// table and anything that works on "what the user sees" (e.g. search) agree.

export interface VisibleRow {
  row: string[]
  /** Index into sheet.rows; selection and edits are keyed by this. */
  rowIndex: number
}

export const DEPICTION_HEADER = 'isRef_image'

export function getVisibleRows(sheet: SheetData): VisibleRow[] {
  const idIndex = sheet.headers.findIndex((header) => header === '@id')
  return sheet.rows
    .map((row, rowIndex) => ({ row, rowIndex }))
    .filter(({ row }) => {
      const hasAnyValue = row.some((cell) => String(cell ?? '').trim() !== '')
      if (!hasAnyValue) return false

      // For entity-style sheets, @id is required. Hide partial rows that have
      // no identifier so stale/invalid rows from prior bugs do not appear.
      if (idIndex >= 0) {
        return String(row[idIndex] ?? '').trim() !== ''
      }

      return true
    })
}

/** Indices of the text/reference columns (excludes hidden and image columns). */
export function getVisibleColumnIndices(headers: string[]): number[] {
  return headers
    .map((header, index) => ({ header, index }))
    .filter(
      ({ header }) =>
        !isHiddenTableColumn(header) && header !== DEPICTION_HEADER,
    )
    .map(({ index }) => index)
}

/** Splits a reference cell into its @ids (comma-separated for multi-select fields). */
export function parseReferenceIds(
  headerName: string,
  rawValue: string,
): string[] {
  const trimmed = String(rawValue ?? '').trim()
  if (!trimmed) return []
  return isMultiSelectField(headerName)
    ? trimmed.split(/,\s*/).filter(Boolean)
    : [trimmed]
}
