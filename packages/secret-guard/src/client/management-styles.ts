export const managementStyles = `
.secret-guard-management {
  --sg-primary: var(--dsh-alias-state-business-primary, #4176e6);
  --sg-border: var(--border, color-mix(in srgb, currentColor 10%, transparent));
  --sg-surface: var(--card, color-mix(in srgb, currentColor 2%, transparent));
  --sg-muted-text: var(--dsh-alias-text-secondary, color-mix(in srgb, currentColor 58%, transparent));
  --sg-subtle: color-mix(in srgb, currentColor 4%, transparent);
  --sg-hover: color-mix(in srgb, currentColor 3%, transparent);
  box-sizing: border-box;
  width: 100%;
  max-width: 1120px;
  height: 100%;
  margin: 0 auto;
  padding: 28px 28px 40px;
  overflow: auto;
  color: inherit;
}
.secret-guard-management * { box-sizing: border-box; }
.secret-guard-management button { font: inherit; }
.sg-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 26px;
}
.sg-title {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  font-size: 22px;
  font-weight: 650;
  letter-spacing: -0.02em;
}
.sg-title svg { color: var(--sg-muted-text); }
.sg-subtitle { margin: 7px 0 0; color: var(--sg-muted-text); font-size: 13px; line-height: 1.5; }
.sg-header-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.sg-section { margin-bottom: 24px; }
.sg-section-heading { display: flex; align-items: center; gap: 8px; margin: 0 2px 10px; }
.sg-section-heading h2 { margin: 0; font-size: 15px; font-weight: 600; }
.sg-count-badge {
  min-width: 22px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--sg-subtle);
  color: var(--sg-muted-text);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.sg-card {
  overflow: hidden;
  border: 1px solid var(--sg-border);
  border-radius: 12px;
  background: var(--sg-surface);
}
.sg-table-scroll { overflow-x: auto; }
.sg-rule-table { width: 100%; min-width: 880px; border-collapse: collapse; table-layout: fixed; font-size: 12px; }
.sg-rule-table th {
  padding: 10px 12px;
  background: var(--sg-subtle);
  color: var(--sg-muted-text);
  font-size: 11px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}
.sg-rule-table td { padding: 12px; border-top: 1px solid var(--sg-border); vertical-align: middle; }
.sg-rule-table tbody tr { transition: background 120ms ease; }
.sg-rule-table tbody tr:hover { background: var(--sg-hover); }
.sg-rule-table th:nth-child(1) { width: 20%; }
.sg-rule-table th:nth-child(2) { width: 16%; }
.sg-rule-table th:nth-child(3) { width: 20%; }
.sg-rule-table th:nth-child(4) { width: 17%; }
.sg-rule-table th:nth-child(5) { width: 9%; }
.sg-rule-table th:nth-child(6) { width: 18%; }
.sg-token {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 3px 8px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--sg-primary) 8%, transparent);
  color: var(--sg-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
  user-select: text;
}
.sg-original-value {
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
.sg-original-placeholder { color: var(--sg-muted-text); letter-spacing: 1px; }
.sg-rule-actions { display: inline-flex; align-items: center; justify-content: flex-end; gap: 2px; white-space: nowrap; }
.sg-actions-cell { text-align: right; }
.sg-time-cell, .sg-count-cell { color: var(--sg-muted-text); font-size: 11px; white-space: nowrap; }
.sg-count-cell { font-weight: 500; }
.secret-guard-management .sg-clickable {
  color: var(--sg-primary);
  background: color-mix(in srgb, var(--sg-primary) 6%, transparent);
}
.secret-guard-management .sg-clickable:hover { background: color-mix(in srgb, var(--sg-primary) 12%, transparent); }
.secret-guard-management .sg-session-button {
  max-width: 100%;
  height: auto;
  min-height: 26px;
  padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--sg-primary) 14%, transparent);
  font-size: 12px;
  text-align: left;
  white-space: normal;
}
.secret-guard-management .sg-delete-button:hover { color: #c43c3c; }
.sg-activity + .sg-activity { border-top: 1px solid var(--sg-border); }
.sg-activity { padding: 15px 16px 16px; }
.sg-activity-header { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; margin-bottom: 10px; }
.sg-activity-title { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 500; }
.sg-activity-title svg { color: var(--sg-muted-text); }
.sg-activity-time { color: var(--sg-muted-text); font-size: 11px; white-space: nowrap; }
.sg-activity-action { margin-left: auto; }
.sg-snippet {
  margin: 0;
  padding: 11px 12px;
  border-radius: 8px;
  background: var(--sg-subtle);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.sg-placeholder {
  padding: 1px 4px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--sg-primary) 11%, transparent);
  color: var(--sg-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.92em;
}
.sg-comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.sg-comparison-card { min-width: 0; padding: 11px 12px; border: 1px solid var(--sg-border); border-radius: 9px; }
.sg-comparison-card.model {
  border-color: color-mix(in srgb, var(--sg-primary) 16%, transparent);
  background: color-mix(in srgb, var(--sg-primary) 4%, transparent);
}
.sg-comparison-card h3 { margin: 0 0 7px; color: var(--sg-muted-text); font-size: 11px; font-weight: 500; }
.sg-comparison-card .sg-snippet { padding: 0; background: transparent; }
.sg-empty { margin: 0; padding: 28px 16px; color: var(--sg-muted-text); font-size: 13px; text-align: center; }
.sg-error {
  margin-bottom: 16px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, #c43c3c 25%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, #c43c3c 7%, transparent);
  color: #c43c3c;
  font-size: 12px;
}
@media (max-width: 720px) {
  .secret-guard-management { padding: 20px 18px 32px; }
  .sg-header { flex-direction: column; gap: 14px; }
  .sg-header-actions { justify-content: flex-start; }
  .sg-comparison { grid-template-columns: 1fr; }
}
@media (max-width: 480px) {
  .sg-activity-action { width: 100%; margin-left: 0; }
  .sg-activity-time { order: 2; }
}
`
