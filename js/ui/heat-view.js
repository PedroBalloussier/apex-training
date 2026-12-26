// Mapas de calor do admin e da demonstração: treinos (dia x hora) e aparelhos (aparelho x hora).
import { t, tl, getLanguage } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { block, empty, num } from './metrics-view.js';
import { stationOf } from '../data/stations.js';

/** Abaixo disto o mapa mostraria acaso, não padrão. */
export const MIN_HEAT = 30;
const STEPS = 5;
const names = (key) => { const w = tl(key); return [1, 2, 3, 4, 5, 6, 0].map((i) => w[i]); };
const dec = (v) => new Intl.NumberFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);

/** Semanas com dados: não dilui a média quando o histórico é mais curto que o período. */
const weeksOf = (h) => Math.max(1, (Math.round((new Date(h.to) - new Date(h.from)) / 864e5) + 1) / 7);
/** Média por semana, ou parcela do total. */
const show = (n, total, weeks, m) => {
  if (m === 'pct') { const p = (n / total) * 100; return p > 0 && p < 0.1 ? '<' + dec(0.1) + '%' : dec(p) + '%'; }
  const v = n / weeks; return v > 0 && v < 0.1 ? '<' + dec(0.1) : dec(v);
};
const hourRange = (cells) => { const hs = cells.map((c) => c[1]); return [Math.min(5, ...hs), Math.max(23, ...hs)]; };

/** rows: [{ label, full, vals: { hora: n } }] */
function grid(rows, [h0, h1], total, weeks, m, unit, name) {
  const hours = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
  const max = Math.max(...rows.flatMap((r) => Object.values(r.vals)), 1);
  return `<div class="hm" style="--hm-n:${hours.length}" role="table" aria-label="${esc(name)}">
    ${rows.map((r) => `<div class="hm-row" role="row"><span class="hm-name" role="rowheader">${esc(r.label)}</span>${hours.map((h) => {
      const n = r.vals[h] || 0, tip = `${r.full || r.label}, ${h}h: ${show(n, total, weeks, m)} ${m === 'pct' ? t('heatmap.ofTotal') : unit}`;
      return `<span class="hm-cell" role="cell" data-l="${n ? Math.max(1, Math.ceil((n / max) * STEPS)) : 0}" data-tip="${esc(tip)}" aria-label="${esc(tip)}"${h - h0 < 4 ? ' data-side="l"' : h1 - h < 4 ? ' data-side="r"' : ''}></span>`;
    }).join('')}</div>`).join('')}
    <div class="hm-row hm-axis" aria-hidden="true"><span></span>${hours.map((h, i) => `<span>${i % 3 === 0 ? h + 'h' : ''}</span>`).join('')}</div></div>
    <div class="hm-legend">${esc(t('heatmap.less'))}${[0, 1, 2, 3, 4, 5].map((l) => `<i class="hm-cell" data-l="${l}"></i>`).join('')}${esc(t('heatmap.more'))}<output class="hm-read">${esc(t('heatmap.tap'))}</output></div>`;
}

/** Os 3 horários mais cheios: [[dia, hora, n]] */
export const heatPeaks = (h) => (h && h.n >= MIN_HEAT ? [...h.work].sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1]).slice(0, 3) : []);
export function peakText(h) {
  const [p] = heatPeaks(h);
  return p ? t('heatmap.peak', { d: names('weekdaysLong')[p[0]], h: p[1], n: show(p[2], h.n, weeksOf(h), 'abs') }) : '';
}
const wait = (h) => empty(t('heatmap.wait', { b: MIN_HEAT, n: num(h.n) }));

export function workHeat(h, m) {
  const title = t('heatmap.work');
  if (h.n < MIN_HEAT) return block(title, t('heatmap.workHint'), wait(h), 'm-wide');
  const wd = names('weekdays'), long = names('weekdaysLong'), weeks = weeksOf(h);
  const rows = wd.map((label, d) => ({ label, full: long[d], vals: Object.fromEntries(h.work.filter((c) => c[0] === d).map((c) => [c[1], c[2]])) }));
  return block(title, t('heatmap.workHint'), `<ol class="hm-peaks">${heatPeaks(h).map(([d, hr, n]) => `<li><strong>${esc(wd[d])} ${hr}h</strong><span class="num">${esc(show(n, h.n, weeks, m))} ${esc(m === 'pct' ? t('heatmap.ofTotal') : t('heatmap.perWeek'))}</span></li>`).join('')}</ol>`
    + grid(rows, hourRange(h.work), h.n, weeks, m, t('heatmap.workUnit'), title), 'm-wide hm-block');
}

/** Junta as séries por aparelho. stations: { aparelho: [[dia, hora, n]] } já pronto na demonstração. */
function byStation(h) {
  if (h.stations) return h.stations;
  const out = {};
  for (const [e, d, hr, n] of h.sets) { const k = stationOf(e); if (k) (out[k] = out[k] || []).push([d, hr, n]); }
  return out;
}

/** day: '' = todos os dias, ou 0 (segunda) a 6. tools = mostra o filtro (tela). */
export function stationHeat(h, m, { day = '', tools = false, top = 10 } = {}) {
  const title = t('heatmap.eq'), all = byStation(h);
  const entries = Object.entries(all);
  if (h.n < MIN_HEAT || !entries.length) return block(title, t('heatmap.eqHint'), wait(h), 'm-wide');
  const sum = (l) => l.reduce((a, c) => a + c[2], 0), on = (c) => day === '' || c[0] === Number(day);
  // Mesmos aparelhos, ordem e escala de horas em qualquer dia, para comparar
  const list = entries.map(([k, c]) => ({ k, c, n: sum(c) })).sort((a, b) => b.n - a.n).slice(0, top);
  const rows = list.map(({ k, c }) => { const vals = {}; c.filter(on).forEach(([, hr, n]) => { vals[hr] = (vals[hr] || 0) + n; }); return { label: t('station.' + k), vals }; });
  const total = sum(entries.flatMap(([, c]) => c.filter(on))) || 1;
  const sel = tools ? `<select class="input hm-day" data-hday aria-label="${esc(t('heatmap.day'))}"><option value="">${esc(t('heatmap.allDays'))}</option>${names('weekdaysLong').map((d, i) => `<option value="${i}" ${String(i) === String(day) ? 'selected' : ''}>${esc(d[0].toUpperCase() + d.slice(1))}</option>`).join('')}</select>` : '';
  const body = rows.some((r) => Object.keys(r.vals).length) ? grid(rows, hourRange(entries.flatMap(([, c]) => c)), total, weeksOf(h), m, t('heatmap.eqUnit'), title) : empty();
  return block(title, t('heatmap.eqHint'), sel + body, 'm-wide hm-block');
}

/** Troca o dia do mapa de aparelhos sem redesenhar a página. */
export function bindHeat(root, h, m, st) {
  const sel = root.querySelector('[data-hday]');
  if (!sel) return;
  sel.addEventListener('change', () => {
    st.day = sel.value;
    const box = sel.closest('.m-block');
    box.outerHTML = stationHeat(h, m, { day: st.day, tools: true });
    bindHeat(root, h, m, st);
    root.querySelector('[data-hday]').focus();
  });
}

/** Soma mapas de academias diferentes. */
export function sumHeat(a, b) {
  const add = (x, y) => { const m = new Map(x.map((c) => [c.slice(0, -1).join('|'), [...c]])); for (const c of y) { const k = c.slice(0, -1).join('|'), e = m.get(k); if (e) e[e.length - 1] += c[c.length - 1]; else m.set(k, [...c]); } return [...m.values()]; };
  // Só quem tem treino define desde quando há dados
  const from = !a.n ? b.from : !b.n ? a.from : a.from < b.from ? a.from : b.from;
  return { ...a, n: a.n + b.n, late: a.late + b.late, from, work: add(a.work, b.work), sets: add(a.sets, b.sets) };
}

// Toque ou clique num quadrado: mostra o número embaixo do mapa (no celular não há mouse por cima)
document.addEventListener('click', (e) => {
  const c = e.target.closest && e.target.closest('.hm .hm-cell[data-tip]');
  if (!c) return;
  const box = c.closest('.m-block');
  box.querySelectorAll('.hm-on').forEach((x) => x.classList.remove('hm-on'));
  c.classList.add('hm-on');
  box.querySelector('.hm-read').textContent = c.dataset.tip;
});
