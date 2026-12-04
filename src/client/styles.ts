/**
 * Component-local styles for Tiered Approvals settings section.
 * Strictly uses verified DSH host `--dsw-alias-*` tokens so light and dark
 * themes stay natively harmonized with zero literal color overrides.
 */
export const SETTINGS_STYLES = `
.dp-root {
  width: 100%;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 4px 0 20px;
  box-sizing: border-box;
}

.dp-root *,
.dp-root *::before,
.dp-root *::after {
  box-sizing: border-box;
}

.dp-root [hidden] {
  display: none !important;
}

.dp-form-fieldset {
  border: none;
  margin: 0;
  padding: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.dp-form-fieldset:disabled {
  opacity: 0.72;
}

.dp-tabpanel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

/* Header & View Switcher */
.dp-header {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.dp-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dp-header-identity {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}

.dp-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.015em;
  color: var(--dsw-alias-label-primary);
}

.dp-status-inline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}

.dp-status-inline[data-tone="active"] {
  color: var(--dsw-alias-state-success-primary);
}

.dp-status-inline[data-tone="warn"] {
  color: var(--dsw-alias-state-warn-primary);
}

.dp-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

.dp-subtitle {
  margin: 0;
  max-width: 64ch;
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

/* Simple / Advanced segmented tabs */
.dp-tabs {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  gap: 2px;
  flex: none;
}

.dp-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.dp-tab:hover:not([aria-selected="true"]) {
  color: var(--dsw-alias-label-primary);
}

.dp-tab[aria-selected="true"] {
  background: var(--dsw-alias-bg-base);
  border-color: var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-primary);
}

.dp-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}

/* Focus outlines */
.dp-tab:focus-visible,
.dp-mode-option:focus-visible,
.dp-btn:focus-visible,
.dp-link-btn:focus-visible,
.dp-details-toggle:focus-visible,
.dp-select:focus-visible,
.dp-input:focus-visible,
.dp-textarea:focus-visible,
.dp-seg-btn:focus-visible,
.dp-switch:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}

/* Notices & Banners */
.dp-banner {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 12.5px;
  line-height: 1.48;
}

.dp-banner[data-tone="info"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1));
}

.dp-banner[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-1));
}

.dp-banner[data-tone="error"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1));
}

.dp-banner[data-tone="success"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1));
}

.dp-banner-lead {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.dp-banner-icon {
  flex: none;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
}

.dp-banner[data-tone="info"] .dp-banner-icon {
  color: var(--dsw-alias-brand-primary);
}

.dp-banner[data-tone="warn"] .dp-banner-icon {
  color: var(--dsw-alias-state-warn-primary);
}

.dp-banner[data-tone="error"] .dp-banner-icon {
  color: var(--dsw-alias-state-error-primary);
}

.dp-banner[data-tone="success"] .dp-banner-icon {
  color: var(--dsw-alias-state-success-primary);
}

.dp-banner-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dp-banner-title {
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-banner-text {
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}

.dp-conflict-banner {
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

.dp-conflict-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dp-conflict-confirm {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 9px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 26%, transparent);
}

.dp-conflict-confirm-text {
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
  flex: 1;
  min-width: 200px;
}

/* Flat sections separated by crisp hairlines */
.dp-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.dp-section-divider {
  padding-top: 16px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}

.dp-section-row-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dp-section-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dp-section-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--dsw-alias-label-primary);
}

.dp-section-desc {
  margin: 0;
  max-width: 66ch;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

/* Compact 4-up Working Mode Chooser */
.dp-mode-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

@media (max-width: 680px) {
  .dp-mode-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.dp-mobile .dp-mode-strip {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 560px) {
  .dp-mode-strip {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dp-mode-option {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.dp-mode-option:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l2);
}

.dp-mode-option:disabled {
  cursor: not-allowed;
}

.dp-mode-option[aria-checked="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
}

.dp-mode-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.dp-mode-lead {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dp-mode-icon {
  flex: none;
  color: var(--dsw-alias-label-secondary);
}

.dp-mode-option[aria-checked="true"] .dp-mode-icon {
  color: var(--dsw-alias-brand-primary);
}

.dp-mode-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dp-mode-default {
  font-size: 11px;
  font-weight: 500;
  color: var(--dsw-alias-brand-primary);
  white-space: nowrap;
}

.dp-mode-short {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--dsw-alias-label-secondary);
}

/* Focal 4-Outcome Policy Ledger ("What happens to my work") */
.dp-ledger {
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.dp-ledger-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}

.dp-ledger-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-ledger-mode {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
}

.dp-outcome-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--dsw-alias-border-l1);
}

.dp-mobile .dp-outcome-grid {
  grid-template-columns: minmax(0, 1fr);
}

@media (max-width: 560px) {
  .dp-outcome-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dp-outcome-cell {
  background: var(--dsw-alias-bg-layer-1);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.dp-outcome-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.dp-outcome-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.dp-outcome-icon[data-outcome="allow"] {
  color: var(--dsw-alias-state-success-primary);
}

.dp-outcome-icon[data-outcome="review"] {
  color: var(--dsw-alias-brand-primary);
}

.dp-outcome-cell[data-fallback="true"] .dp-outcome-icon[data-outcome="review"] {
  color: var(--dsw-alias-state-warn-primary);
}

.dp-outcome-icon[data-outcome="ask"] {
  color: var(--dsw-alias-state-warn-primary);
}

.dp-outcome-icon[data-outcome="deny"] {
  color: var(--dsw-alias-state-error-primary);
}

.dp-outcome-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-outcome-fallback {
  font-size: 11px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
  color: var(--dsw-alias-state-warn-primary);
  white-space: nowrap;
}

.dp-outcome-body {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

.dp-ledger-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
}

.dp-ledger-rules {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  min-width: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.dp-muted-icon {
  color: var(--dsw-alias-label-secondary);
  flex: none;
}

.dp-ledger-rules-text {
  font-variant-numeric: tabular-nums;
}

.dp-link-btn {
  border: none;
  background: transparent;
  padding: 2px 4px;
  margin: -2px 0;
  border-radius: 4px;
  color: var(--dsw-alias-brand-primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.dp-link-btn:hover {
  text-decoration: underline;
}

.dp-details-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  padding: 2px 4px;
  margin: -2px -4px -2px 0;
  border-radius: 4px;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 120ms ease;
}

.dp-details-toggle:hover {
  color: var(--dsw-alias-label-primary);
}

.dp-chevron {
  flex: none;
  transition: transform 160ms ease;
}

.dp-details-toggle[aria-expanded="true"] .dp-chevron,
.dp-chevron-open {
  transform: rotate(180deg);
}

@keyframes dp-reveal {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.dp-ledger-details {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  padding: 12px 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  animation: dp-reveal 140ms ease-out;
}

.dp-mobile .dp-ledger-details {
  grid-template-columns: minmax(0, 1fr);
}

@media (max-width: 560px) {
  .dp-ledger-details {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dp-details-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.dp-details-heading {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-details-note {
  margin: -4px 0 2px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--dsw-alias-label-secondary);
}

.dp-example-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dp-example-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.dp-example-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.dp-example-action {
  color: var(--dsw-alias-label-secondary);
  min-width: 0;
  overflow-wrap: anywhere;
}

.dp-outcome-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex: none;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
}

.dp-outcome-chip[data-outcome="allow"],
.dp-outcome-chip[data-decision="allow"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dp-outcome-chip[data-outcome="review"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.dp-outcome-chip[data-outcome="ask"],
.dp-outcome-chip[data-decision="cancel"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}

.dp-outcome-chip[data-outcome="deny"],
.dp-outcome-chip[data-decision="deny"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dp-precedence-list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

/* Native Controls */
.dp-control-row {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: end;
}

.dp-mobile .dp-control-row {
  grid-template-columns: minmax(0, 1fr);
}

@media (max-width: 560px) {
  .dp-control-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dp-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.dp-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dp-count {
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
}

.dp-select,
.dp-input {
  width: 100%;
  min-height: 32px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.4;
  transition: border-color 120ms ease;
}

.dp-select:disabled,
.dp-input:disabled,
.dp-textarea:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dp-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.dp-textarea {
  width: 100%;
  min-height: 76px;
  padding: 8px 10px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.5;
  resize: vertical;
  transition: border-color 120ms ease;
}

.dp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 32px;
  padding: 0 12px;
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

.dp-btn:hover:not(:disabled) {
  border-color: var(--dsw-alias-brand-primary);
}

.dp-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dp-btn-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}

.dp-btn-primary:hover:not(:disabled) {
  opacity: 0.92;
}

.dp-btn-danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 42%, transparent);
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, transparent);
}

.dp-btn-danger:hover:not(:disabled) {
  border-color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
}

.dp-btn-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  padding: 0 8px;
  min-height: 28px;
  font-size: 12px;
}

.dp-btn-ghost:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  border-color: transparent;
}

.dp-btn-sm {
  min-height: 28px;
  padding: 0 10px;
  font-size: 12px;
}

.dp-inline-feedback {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border-radius: 7px;
  font-size: 12px;
  line-height: 1.45;
  border: 1px solid var(--dsw-alias-border-l1);
}

.dp-inline-feedback[data-tone="success"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dp-inline-feedback[data-tone="error"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dp-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

.dp-empty-note {
  margin: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.dp-callout-note {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 10px;
  border-radius: 7px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, transparent);
  font-size: 12px;
  line-height: 1.46;
  color: var(--dsw-alias-label-secondary);
}

.dp-callout-icon {
  flex: none;
  margin-top: 2px;
  color: var(--dsw-alias-state-warn-primary);
}

/* Trusted Dirs */
.dp-dir-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  overflow: hidden;
}

.dp-dir-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.dp-dir-item:last-child {
  border-bottom: none;
}

.dp-dir-path {
  min-width: 0;
  flex: 1;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
}

.dp-dir-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.dp-mobile .dp-dir-item {
  flex-direction: column;
  align-items: stretch;
}

.dp-mobile .dp-dir-actions {
  justify-content: space-between;
}

@media (max-width: 560px) {
  .dp-dir-item {
    flex-direction: column;
    align-items: stretch;
  }
  .dp-dir-actions {
    justify-content: space-between;
  }
}

.dp-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
}

.dp-seg-btn {
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.dp-seg-btn[aria-pressed="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.dp-dir-add {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
  align-items: center;
}

.dp-mobile .dp-dir-add {
  grid-template-columns: minmax(0, 1fr);
}

@media (max-width: 560px) {
  .dp-dir-add {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dp-field-error {
  margin: 0;
  font-size: 12px;
  color: var(--dsw-alias-state-error-primary);
}

/* Switch control */
.dp-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-switch-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dp-switch-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dp-switch {
  position: relative;
  width: 36px;
  height: 20px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  padding: 0;
  cursor: pointer;
  flex: none;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.dp-switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary);
  border-color: var(--dsw-alias-brand-primary);
}

.dp-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
  transition: transform 140ms ease, background-color 140ms ease;
}

.dp-switch[aria-checked="true"] .dp-switch-thumb {
  transform: translateX(16px);
  background: var(--dsw-alias-bg-base);
}

/* Grants revoke */
.dp-grants-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-grants-count {
  font-size: 12.5px;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
}

.dp-confirm-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1));
}

.dp-confirm-copy {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
}

.dp-danger-icon {
  flex: none;
  color: var(--dsw-alias-state-error-primary);
}

.dp-btn-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* Audit trace */
.dp-audit-list {
  display: flex;
  flex-direction: column;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  overflow: hidden;
}

.dp-audit-meta {
  padding: 6px 10px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}

.dp-audit-empty {
  padding: 12px;
}

.dp-audit-row {
  display: grid;
  grid-template-columns: minmax(72px, 1fr) auto auto minmax(90px, 1.4fr) auto;
  gap: 10px;
  align-items: center;
  padding: 7px 10px;
  font-size: 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.dp-audit-row:last-child {
  border-bottom: none;
}

.dp-mobile .dp-audit-row {
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 8px;
}

@media (max-width: 560px) {
  .dp-audit-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 8px;
  }
}

.dp-audit-source {
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}

.dp-code-cell {
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dp-time-cell {
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Sticky Save Footer */
.dp-save-bar {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-overlay);
}

.dp-save-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dp-save-status {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dp-save-hint {
  font-size: 11.5px;
  color: var(--dsw-alias-state-warn-primary);
}

.dp-loading-box {
  padding: 24px 14px;
  text-align: center;
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

@media (prefers-reduced-motion: reduce) {
  .dp-tab,
  .dp-mode-option,
  .dp-details-toggle,
  .dp-chevron,
  .dp-ledger-details,
  .dp-select,
  .dp-input,
  .dp-textarea,
  .dp-btn,
  .dp-seg-btn,
  .dp-switch,
  .dp-switch-thumb {
    transition: none !important;
    animation: none !important;
  }
}
`
