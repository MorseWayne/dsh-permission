/**
 * Component-local styles for the File Rule Editor.
 * Strictly uses verified DSH host `--dsw-alias-*` tokens with `.dp-re-*` class
 * names so light/dark themes stay native and never collide with host or section styles.
 */
export const RULE_EDITOR_STYLES = `
.dp-re-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
}

.dp-re-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dp-re-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--dsw-alias-label-primary);
}

.dp-re-priority {
  margin: 0;
  max-width: 72ch;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

/* Scope switcher + toolbar */
.dp-re-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.dp-re-tabs {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  gap: 2px;
}

.dp-re-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.dp-re-tab:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
}

.dp-re-tab:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.dp-re-tab[aria-selected="true"] {
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-border-l1);
}

.dp-re-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent);
  color: var(--dsw-alias-label-secondary);
}

.dp-re-tab[aria-selected="true"] .dp-re-tab-count {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.dp-re-toolbar-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.dp-re-counter {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}

/* Scope context strip */
.dp-re-scope-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-project-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11.5px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.dp-re-locked-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-re-locked-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dp-re-locked-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-re-locked-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

/* Surface panel for rules */
.dp-re-surface {
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  overflow: hidden;
}

.dp-re-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 14px;
}

.dp-re-empty-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-re-empty-desc {
  margin: 0;
  max-width: 64ch;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

/* Ordered rule list */
.dp-re-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.dp-re-row {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  transition: background-color 120ms ease;
}

.dp-re-row:last-child {
  border-bottom: none;
}

.dp-re-row[data-matched="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1));
}

.dp-re-rank {
  min-width: 22px;
  text-align: right;
  font-size: 11.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-op-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 7px;
  border-radius: 5px;
  font-size: 11.5px;
  font-weight: 500;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}

.dp-re-pattern-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

.dp-re-pattern {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.dp-re-kind-tag {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 10%, transparent);
  white-space: nowrap;
}

.dp-re-matched-pill {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, transparent);
  color: var(--dsw-alias-brand-primary);
  white-space: nowrap;
}

/* Action semantic badges */
.dp-re-action-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  border: 1px solid var(--dsw-alias-border-l1);
  white-space: nowrap;
}

.dp-re-action-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

.dp-re-action-badge[data-action="allow"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dp-re-action-badge[data-action="review"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.dp-re-action-badge[data-action="ask"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 36%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}

.dp-re-action-badge[data-action="deny"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 36%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dp-re-row-controls {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* Compact buttons & controls */
.dp-re-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 32px;
  padding: 0 11px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 120ms ease, background-color 120ms ease, opacity 120ms ease;
}

.dp-re-btn:hover:not(:disabled) {
  border-color: var(--dsw-alias-brand-primary);
}

.dp-re-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dp-re-btn-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}

.dp-re-btn-primary:hover:not(:disabled) {
  opacity: 0.92;
}

.dp-re-btn-ghost {
  min-height: 28px;
  padding: 0 7px;
  border-color: transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}

.dp-re-btn-ghost:hover:not(:disabled) {
  border-color: transparent;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
  color: var(--dsw-alias-label-primary);
}

.dp-re-btn-danger:hover:not(:disabled) {
  border-color: transparent;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dp-re-icon-btn {
  min-width: 28px;
  min-height: 28px;
  padding: 0;
}

/* Segmented control */
.dp-re-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  gap: 2px;
}

.dp-re-seg-btn {
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  min-height: 26px;
  padding: 0 9px;
  border-radius: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.dp-re-seg-btn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
}

.dp-re-seg-btn[aria-pressed="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.dp-re-seg-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Rule Add / Edit Form */
.dp-re-form {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 12px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-re-form-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-re-form-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.dp-re-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.dp-re-field-grow {
  flex: 1 1 240px;
}

.dp-re-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-input-wrap {
  display: flex;
  align-items: center;
  min-height: 34px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  overflow: hidden;
  transition: border-color 120ms ease;
}

.dp-re-input-wrap:focus-within {
  border-color: var(--dsw-alias-brand-primary);
}

.dp-re-input-wrap[data-invalid="true"] {
  border-color: var(--dsw-alias-state-error-primary);
}

.dp-re-input {
  width: 100%;
  min-width: 0;
  min-height: 32px;
  padding: 0 10px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.4;
}

.dp-re-input:focus {
  outline: none;
}

.dp-re-input:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dp-re-input-suffix {
  display: inline-flex;
  align-items: center;
  padding: 0 9px;
  min-height: 32px;
  border-left: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  white-space: nowrap;
}

.dp-re-help {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-effective {
  margin: 0;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  overflow-wrap: anywhere;
}

/* 4-choice action grid */
.dp-re-action-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.dp-re-action-opt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 8px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
}

.dp-re-action-opt:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
}

.dp-re-action-opt[aria-checked="true"][data-action="allow"] {
  border-color: var(--dsw-alias-state-success-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-state-success-primary);
}

.dp-re-action-opt[aria-checked="true"][data-action="review"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-brand-primary);
}

.dp-re-action-opt[aria-checked="true"][data-action="ask"] {
  border-color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 11%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-state-warn-primary);
}

.dp-re-action-opt[aria-checked="true"][data-action="deny"] {
  border-color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-state-error-primary);
}

.dp-re-error-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.dp-re-error {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--dsw-alias-state-error-primary);
}

.dp-re-form-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 2px;
}

.dp-re-form-buttons {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.dp-re-reorder-hint {
  margin: 0;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}

/* Preview tester strip */
.dp-re-preview {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-re-preview-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dp-re-preview-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-re-preview-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-preview-controls {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

.dp-re-preview-result {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 11px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
}

.dp-re-preview-result-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.dp-re-preview-result-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-preview-detail {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.dp-re-preview-sub {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--dsw-alias-label-secondary);
}

.dp-re-preview-warn {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent);
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--dsw-alias-state-warn-primary);
}

/* Focus outlines */
.dp-re-tab:focus-visible,
.dp-re-btn:focus-visible,
.dp-re-seg-btn:focus-visible,
.dp-re-action-opt:focus-visible,
.dp-re-row:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}

/* Mobile adaptation */
.dp-mobile .dp-re-action-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.dp-mobile .dp-re-row {
  grid-template-columns: auto auto minmax(0, 1fr);
  gap: 6px 8px;
}

.dp-mobile .dp-re-action-badge {
  grid-column: 1 / 3;
  justify-self: start;
}

.dp-mobile .dp-re-row-controls {
  grid-column: 3 / 4;
  justify-self: end;
}

.dp-mobile .dp-re-preview-controls {
  grid-template-columns: minmax(0, 1fr);
}

@media (max-width: 560px) {
  .dp-re-action-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dp-re-row {
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 6px 8px;
  }

  .dp-re-action-badge {
    grid-column: 1 / 3;
    justify-self: start;
  }

  .dp-re-row-controls {
    grid-column: 3 / 4;
    justify-self: end;
  }

  .dp-re-preview-controls {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dp-re-tab,
  .dp-re-row,
  .dp-re-btn,
  .dp-re-seg-btn,
  .dp-re-input-wrap,
  .dp-re-action-opt {
    transition: none !important;
  }
}
`
