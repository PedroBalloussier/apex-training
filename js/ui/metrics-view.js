// Blocos visuais das métricas (admin e demonstração de academia). Recebe números prontos e devolve HTML.
import { t, tl, getLanguage } from '../i18n/index.js';
import { esc } from '../utils/dom.js';

const loc = () => (getLanguage() === 'en' ? 'en-GB' : 'pt-BR');
export const num = (n) => new Intl.NumberFormat(loc()).format(n);
export const pct = (n, base) => (base ? Math.round((n / base) * 100) + '%' : '—');
export const shortDate = (iso) => new Intl.DateTimeFormat(loc(), { day: '2-digit', month: '2-digit' }).format(new Date(iso + 'T12:00:00'));
export const ofText = (n, base) => (base ? t('metrics.of', { n: num(n), b: num(base) }) : t('metrics.noBase'));

/** Valor com base, no modo escolhido. A base aparece sempre. */
export function ratio(n, base, mode) {
  if (!base) return { v: '—', s: t('metrics.noBase') };
  return mode === 'pct' ? { v: pct(n, base), s: ofText(n, base) } : { v: num(n), s: t('metrics.ofBase', { b: num(base) }) };
}

export const kpiCard = (label, v, sub, hint) => `<div class="kpi" ${hint ? `title="${esc(hint)}"` : ''}><span class="kpi-label">${esc(label)}</span>
  <span class="kpi-value num">${esc(v)}</span><span class="kpi-sub">${esc(sub || '')}</span></div>`;
export const kpiRatio = (label, n, base, mode, hint, unit) => { const r = ratio(n, base, mode); return kpiCard(label, r.v, base && unit ? `${r.s} ${unit}` : r.s, hint); };

export const block = (title, hint, body, cls = '') => `<div class="card m-block ${cls}"><div class="m-head"><h3>${esc(title)}</h3>${hint ? `<p class="setting-hint">${esc(hint)}</p>` : ''}</div>${body}</div>`;
export const empty = (text) => `<p class="muted m-empty">${esc(text || t('metrics.empty'))}</p>`;

/** Colunas. rows: [{ label, value, text, tip }]; todos os rótulos cabem em qualquer largura (mostra 1 a cada N). */
export function columns(rows, { name = '', every = 0, showValues = rows.length <= 13 } = {}) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!max) return empty();
  const step = every || Math.ceil(rows.length / 7);
  // Números longos não cabem sobre todas as colunas: mostra os mesmos que têm rótulo embaixo
  const long = rows.length * Math.max(...rows.map((r) => String(r.text ?? num(r.value)).length)) > 48;
  return `<div class="m-cols ${rows.length > 7 ? 'm-dense' : ''}" role="img" aria-label="${esc(name + ': ' + rows.map((r) => `${r.label} ${r.text ?? r.value}`).join(', '))}">
    ${rows.map((r, i) => `<div class="m-col" tabindex="0" data-tip="${esc(r.tip || `${r.label}: ${r.text ?? num(r.value)}`)}">
      <span class="m-col-plot">${showValues && r.value && (!long || i % step === 0) ? `<b class="num">${esc(r.text ?? num(r.value))}</b>` : ''}<i style="height:${((r.value / max) * 82).toFixed(1)}%"></i></span>
      <span class="m-col-label">${i % step === 0 ? esc(r.label) : '&nbsp;'}</span></div>`).join('')}</div>`;
}

/** Barras horizontais. rows: [{ label, n, base }]. Com base, o modo % usa a base; sem base, só o número. */
export function bars(rows, mode) {
  if (!rows.some((r) => r.n > 0)) return empty();
  const max = Math.max(...rows.map((r) => (r.base ? r.n / r.base : r.n)), 0) || 1;
  const full = rows.every((r) => r.base);
  return `<div class="m-bars">${rows.map((r) => {
    const w = full ? (r.n / r.base) * 100 : (r.n / max) * 100;
    const val = r.base ? (mode === 'pct' ? pct(r.n, r.base) : num(r.n)) : num(r.n);
    return `<div class="m-bar" title="${esc(r.label + ': ' + (r.base ? ofText(r.n, r.base) : num(r.n)))}"><span class="m-bar-label">${esc(r.label)}</span>
      <span class="m-bar-value num"><b>${esc(val)}</b>${r.base ? `<small>${esc(mode === 'pct' ? ofText(r.n, r.base) : t('metrics.ofBase', { b: num(r.base) }))}</small>` : ''}</span>
      <span class="m-bar-track"><i style="width:${Math.min(100, w).toFixed(1)}%"></i></span></div>`;
  }).join('')}</div>`;
}

/** textCols: colunas de texto (alinhadas à esquerda). No celular, cada linha vira um bloco com os rótulos. */
export function table(head, rows, textCols = []) {
  const cls = (i) => (!i || textCols.includes(i) ? '' : 'r');
  return `<div class="m-table-wrap"><table class="m-table"><thead><tr>${head.map((h, i) => `<th scope="col" class="${cls(i)}">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="${cls(i)} num" data-label="${esc(head[i])}">${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/** Blocos comuns às duas telas. */
export const funnelBlock = (d, mode, labels = tl('metrics.funnel')) => block(t('metrics.funnelTitle'), t('metrics.funnelHint'),
  d.funnel[0] ? bars(d.funnel.map((n, i) => ({ label: labels[i], n, base: d.funnel[0] })), mode) : empty(t('metrics.noSignups')));
export const retentionBlock = (d, mode) => block(t('metrics.retTitle'), t('metrics.retHint'),
  bars2(d.retention.map((r) => ({ label: t('metrics.weekN', { n: r.w }), n: r.n, base: r.base })), mode));
// Retenção pode ter semanas ainda sem base: mostra "sem dados" em vez de zero
function bars2(rows, mode) {
  const ok = rows.filter((r) => r.base);
  return (ok.length ? bars(ok.map((r) => ({ ...r })), mode) || '' : '') + (rows.length > ok.length ? `<p class="setting-hint">${esc(t('metrics.notYet', { w: rows.filter((r) => !r.base).map((r) => r.label).join(', ') }))}</p>` : '');
}
export const weeklyBlock = (d) => block(t('metrics.weeklyTitle'), t('metrics.weeklyHint'),
  d.weekly.length ? columns(d.weekly.map((w) => ({ label: shortDate(w.w), value: w.presences, tip: t('metrics.weekTip', { d: shortDate(w.w), n: num(w.presences) }) })), { name: t('metrics.weeklyTitle') }) : empty());
export const goalWeekBlock = (d, mode) => block(t('metrics.goalWeekTitle'), t('metrics.goalWeekHint'),
  d.weekly.some((w) => w.base) ? columns(d.weekly.map((w) => ({ label: shortDate(w.w), value: mode === 'pct' ? (w.base ? w.met / w.base : 0) : w.met,
    text: mode === 'pct' ? pct(w.met, w.base) : num(w.met), tip: `${shortDate(w.w)}: ${ofText(w.met, w.base)}` })), { name: t('metrics.goalWeekTitle') }) : empty());
export function weekdaysBlock(d, mode) {
  const names = tl('weekdays'); const total = d.weekdays.reduce((a, b) => a + b, 0);
  return block(t('metrics.weekdaysTitle'), t('metrics.weekdaysHint'), columns([1, 2, 3, 4, 5, 6, 0].map((j, i) => ({ label: names[j], value: d.weekdays[i],
    text: mode === 'pct' ? pct(d.weekdays[i], total) : num(d.weekdays[i]) })), { name: t('metrics.weekdaysTitle'), every: 1 }));
}
export const hoursBlock = (d) => block(t('metrics.hoursTitle'), t('metrics.hoursHint'),
  columns(d.hours.map((v, h) => ({ label: h + 'h', value: v })).slice(5), { name: t('metrics.hoursTitle'), every: 3, showValues: false }));
export function goalsBlock(d, mode) {
  const total = d.goals.reduce((a, g) => a + g.n, 0);
  return block(t('metrics.goalsTitle'), t('metrics.goalsHint'), bars(d.goals.map((g) => ({ label: goalName(g.k), n: g.n, base: total })), mode));
}
export const goalName = (k) => { const v = t('goals.' + k); return v === 'goals.' + k ? k : v; };
