import type { KeyboardEvent } from 'react'
import type { FileRule } from '../../../shared/rules.ts'
import {
  actionLabel,
  copyText,
  operationLabel,
  type RuleEditorLocale,
} from '../../rule-editor-copy.ts'
import { isDirectoryPattern } from './logic.ts'

export interface RuleRowProps {
  locale: RuleEditorLocale
  rule: FileRule
  index: number
  total: number
  disabled: boolean
  isMatched: boolean
  onMove: (index: number, direction: -1 | 1) => void
  onEdit: (rule: FileRule) => void
  onDelete: (id: string) => void
}

function ArrowUpIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 3.5V12.5M8 3.5L4.5 7M8 3.5L11.5 7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ArrowDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 12.5V3.5M8 12.5L4.5 9M8 12.5L11.5 9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function RuleRow({
  locale,
  rule,
  index,
  total,
  disabled,
  isMatched,
  onMove,
  onEdit,
  onDelete,
}: RuleRowProps) {
  const isFirst = index === 0
  const isLast = index === total - 1
  const isDir = isDirectoryPattern(rule.pattern)

  const handleRowKeyDown = (e: KeyboardEvent<HTMLLIElement>) => {
    if (disabled || !e.altKey) return
    if (e.key === 'ArrowUp' && !isFirst) {
      e.preventDefault()
      onMove(index, -1)
    } else if (e.key === 'ArrowDown' && !isLast) {
      e.preventDefault()
      onMove(index, 1)
    }
  }

  return (
    <li
      className="dp-re-row"
      data-matched={isMatched ? 'true' : undefined}
      tabIndex={0}
      aria-label={copyText(locale, 'row.priorityLabel', { index: index + 1 })}
      onKeyDown={handleRowKeyDown}
    >
      <span className="dp-re-rank" aria-hidden="true">
        {index + 1}
      </span>

      <span className="dp-re-op-tag">{operationLabel(locale, rule.operation)}</span>

      <div className="dp-re-pattern-cell">
        <span className="dp-re-pattern">{rule.pattern}</span>
        <span className="dp-re-kind-tag">
          {copyText(locale, isDir ? 'row.kindDir' : 'row.kindFile')}
        </span>
        {isMatched ? (
          <span className="dp-re-matched-pill">{copyText(locale, 'row.matchedTag')}</span>
        ) : null}
      </div>

      <span className="dp-re-action-badge" data-action={rule.action}>
        <span className="dp-re-action-dot" aria-hidden="true" />
        <span>{actionLabel(locale, rule.action)}</span>
      </span>

      <div className="dp-re-row-controls">
        <button
          type="button"
          className="dp-re-btn dp-re-btn-ghost dp-re-icon-btn"
          disabled={disabled || isFirst}
          aria-label={copyText(locale, 'row.moveUp', { pattern: rule.pattern })}
          onClick={() => onMove(index, -1)}
        >
          <ArrowUpIcon />
        </button>
        <button
          type="button"
          className="dp-re-btn dp-re-btn-ghost dp-re-icon-btn"
          disabled={disabled || isLast}
          aria-label={copyText(locale, 'row.moveDown', { pattern: rule.pattern })}
          onClick={() => onMove(index, 1)}
        >
          <ArrowDownIcon />
        </button>
        <button
          type="button"
          className="dp-re-btn dp-re-btn-ghost"
          disabled={disabled}
          aria-label={copyText(locale, 'row.editAria', { pattern: rule.pattern })}
          onClick={() => onEdit(rule)}
        >
          {copyText(locale, 'row.edit')}
        </button>
        <button
          type="button"
          className="dp-re-btn dp-re-btn-ghost dp-re-btn-danger"
          disabled={disabled}
          aria-label={copyText(locale, 'row.deleteAria', { pattern: rule.pattern })}
          onClick={() => onDelete(rule.id)}
        >
          {copyText(locale, 'row.delete')}
        </button>
      </div>
    </li>
  )
}
