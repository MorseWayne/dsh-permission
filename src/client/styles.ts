/**
 * Component-local styles for Tiered Approvals settings section.
 * Uses only verified DSH host `--dsw-alias-*` tokens so light and dark themes
 * stay natively harmonized without literal color overrides.
 */
export const SETTINGS_STYLES = `
.dp-root {
  width: 100%;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13.5px;
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 6px 0 20px;
  box-sizing: border-box;
}

.dp-root *,
.dp-root *::before,
.dp-root *::after {
  box-sizing: border-box;
}

.dp-form-fieldset {
  border: none;
  margin: 0;
  padding: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.dp-form-fieldset:disabled {
  opacity: 0.72;
}

.dp-header {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.dp-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dp-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: var(--dsw-alias-label-primary);
}

.dp-subtitle {
  margin: 0;
  max-width: 66ch;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

.dp-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}

.dp-status-pill[data-tone="active"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dp-status-pill[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}

.dp-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

.dp-banner {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 12.5px;
  line-height: 1.5;
}

.dp-banner[data-tone="info"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary);
}

.dp-banner[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 38%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, var(--dsw-alias-bg-layer-1));
}

.dp-banner[data-tone="error"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, var(--dsw-alias-bg-layer-1));
}

.dp-banner[data-tone="success"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, var(--dsw-alias-bg-layer-1));
}

.dp-banner-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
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

.dp-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dp-section-head {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.dp-section-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--dsw-alias-label-primary);
}

.dp-section-desc {
  margin: 0;
  max-width: 68ch;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

/* Scenario 2x2 posture matrix — the focal interactive element */
.dp-scenario-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.dp-mobile .dp-scenario-grid {
  grid-template-columns: minmax(0, 1fr);
}

@media (max-width: 560px) {
  .dp-scenario-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dp-scenario-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px 14px;
  border-radius: 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.dp-scenario-card:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l2);
}

.dp-scenario-card:disabled {
  cursor: not-allowed;
}

.dp-scenario-card[aria-checked="true"] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
}

.dp-scenario-card:focus-visible,
.dp-btn:focus-visible,
.dp-select:focus-visible,
.dp-input:focus-visible,
.dp-textarea:focus-visible,
.dp-disclosure-btn:focus-visible,
.dp-seg-btn:focus-visible,
.dp-switch:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}

.dp-scenario-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dp-scenario-name-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dp-radio-ring {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  transition: border-color 140ms ease;
}

.dp-scenario-card[aria-checked="true"] .dp-radio-ring {
  border-color: var(--dsw-alias-brand-primary);
}

.dp-radio-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-brand-primary);
  transform: scale(0);
  transition: transform 140ms ease;
}

.dp-scenario-card[aria-checked="true"] .dp-radio-dot {
  transform: scale(1);
}

.dp-scenario-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-rec-tag {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent);
  color: var(--dsw-alias-brand-primary);
  white-space: nowrap;
}

.dp-scenario-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: var(--dsw-alias-label-secondary);
}

.dp-posture-meter {
  margin-top: auto;
  padding-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dp-posture-bar {
  display: flex;
  height: 4px;
  border-radius: 999px;
  overflow: hidden;
  gap: 2px;
  background: transparent;
}

.dp-posture-seg-rule {
  background: var(--dsw-alias-state-success-primary);
  opacity: 0.72;
  border-radius: 999px;
}

.dp-posture-seg-model {
  background: var(--dsw-alias-brand-primary);
  opacity: 0.78;
  border-radius: 999px;
}

.dp-posture-seg-human {
  background: var(--dsw-alias-state-warn-primary);
  opacity: 0.8;
  border-radius: 999px;
}

.dp-scenario-card[aria-checked="true"] .dp-posture-seg-rule,
.dp-scenario-card[aria-checked="true"] .dp-posture-seg-model,
.dp-scenario-card[aria-checked="true"] .dp-posture-seg-human {
  opacity: 1;
}

.dp-posture-legend {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}

.dp-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.dp-legend-swatch {
  width: 6px;
  height: 6px;
  border-radius: 2px;
}

/* Reviewer controls */
.dp-reviewer-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-control-row {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr) auto;
  gap: 10px;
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
  gap: 5px;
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

.dp-select,
.dp-input {
  width: 100%;
  min-height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  transition: border-color 140ms ease;
}

.dp-select:disabled,
.dp-input:disabled,
.dp-textarea:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dp-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
}

.dp-textarea {
  width: 100%;
  min-height: 82px;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  resize: vertical;
  transition: border-color 140ms ease;
}

.dp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 140ms ease, background-color 140ms ease, opacity 140ms ease;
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
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 13%, transparent);
}

.dp-btn-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  padding: 0 8px;
  min-height: 30px;
  font-size: 12.5px;
}

.dp-btn-ghost:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  border-color: transparent;
}

.dp-btn-sm {
  min-height: 30px;
  padding: 0 10px;
  font-size: 12px;
}

.dp-inline-feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  border-radius: 8px;
  font-size: 12.5px;
  line-height: 1.45;
  border: 1px solid var(--dsw-alias-border-l1);
}

.dp-inline-feedback[data-tone="success"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dp-inline-feedback[data-tone="error"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 36%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dp-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

.dp-note-warn {
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, transparent);
  color: var(--dsw-alias-label-secondary);
}

/* Advanced Settings Disclosure */
.dp-disclosure {
  border-top: 1px solid var(--dsw-alias-border-l1);
  padding-top: 14px;
  display: flex;
  flex-direction: column;
}

.dp-disclosure-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.dp-disclosure-btn:hover {
  border-color: var(--dsw-alias-border-l2);
}

.dp-disclosure-lead {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dp-disclosure-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dp-disclosure-summary {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dp-chevron {
  flex: none;
  color: var(--dsw-alias-label-secondary);
  transition: transform 180ms ease;
}

.dp-disclosure-btn[aria-expanded="true"] .dp-chevron {
  transform: rotate(180deg);
}

@keyframes dp-panel-reveal {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.dp-disclosure-panel {
  animation: dp-panel-reveal 160ms ease-out;
}

.dp-advanced-stack {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-top: 18px;
}

.dp-subblock {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.dp-subblock:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

/* Trusted Dirs */
.dp-dir-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dp-dir-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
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
  gap: 8px;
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
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
}

.dp-seg-btn {
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 9px;
  border-radius: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.dp-seg-btn[aria-pressed="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, transparent);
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
  padding: 10px 12px;
  border-radius: 9px;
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
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dp-switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  padding: 0;
  cursor: pointer;
  flex: none;
  transition: background-color 150ms ease, border-color 150ms ease;
}

.dp-switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary);
  border-color: var(--dsw-alias-brand-primary);
}

.dp-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
  transition: transform 150ms ease, background-color 150ms ease;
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
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-confirm-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1));
}

.dp-btn-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

/* Audit trace */
.dp-audit-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.dp-audit-list {
  display: flex;
  flex-direction: column;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  overflow: hidden;
}

.dp-audit-meta {
  padding: 7px 11px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}

.dp-audit-row {
  display: grid;
  grid-template-columns: minmax(72px, 1fr) auto auto minmax(90px, 1.4fr) auto;
  gap: 10px;
  align-items: center;
  padding: 8px 11px;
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

.dp-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
}

.dp-badge[data-decision="allow"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dp-badge[data-decision="deny"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dp-badge[data-decision="cancel"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 34%, transparent);
  color: var(--dsw-alias-state-warn-primary);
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
  padding: 11px 14px;
  border-radius: 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-overlay);
}

.dp-save-status {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dp-loading-box {
  padding: 28px 16px;
  text-align: center;
  color: var(--dsw-alias-label-secondary);
  border-radius: 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.dp-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

@media (prefers-reduced-motion: reduce) {
  .dp-scenario-card,
  .dp-radio-ring,
  .dp-radio-dot,
  .dp-select,
  .dp-input,
  .dp-textarea,
  .dp-btn,
  .dp-disclosure-btn,
  .dp-chevron,
  .dp-disclosure-panel,
  .dp-seg-btn,
  .dp-switch,
  .dp-switch-thumb {
    transition: none !important;
    animation: none !important;
  }
}
`
