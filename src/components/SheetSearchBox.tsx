import React from 'react'
import { UiIcons } from '../config/icons'
import './SheetSearchBox.css'

interface SheetSearchBoxProps {
  query: string
  onQueryChange: (query: string) => void
  matchCount: number
  totalCount: number
}

export default function SheetSearchBox({
  query,
  onQueryChange,
  matchCount,
  totalCount,
}: SheetSearchBoxProps) {
  const isFiltering = query.trim() !== ''

  return (
    // The page root treats clicks as "close the drawer", so keep them here.
    <div className="sheet-search" onClick={(e) => e.stopPropagation()}>
      <span className="sheet-search-field">
        <span className="sheet-search-icon" aria-hidden="true">
          {UiIcons.search}
        </span>
        <input
          type="search"
          className="sheet-search-input"
          placeholder="Search this sheet…"
          aria-label="Search rows in this sheet"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.preventDefault()
              onQueryChange('')
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="sheet-search-clear"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => onQueryChange('')}
          >
            ×
          </button>
        )}
      </span>
      {isFiltering && (
        <span className="sheet-search-count" aria-live="polite">
          {matchCount} of {totalCount} row{totalCount === 1 ? '' : 's'}
        </span>
      )}
    </div>
  )
}
