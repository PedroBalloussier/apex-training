// PDF das métricas do admin: uma, várias ou todas as academias. Só números agregados, sem nomes de pessoas.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { loadCatalog } from '../data/catalog.js';
import { rpc, adminError } from './admin.js';
import { kpiGrid, coreBlocks, detailBlocks, gymsTable, gymName, combine, insightsHtml, pendingBox, MIN_GROUP } from '../ui/admin-blocks.js';

const fmt = (d) => new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
const day = (iso) => fmt(new Date(iso + 'T12:00:00'));

/** Números e mapas de calor de um recorte (todas, uma academia ou "Outros"). */
export async function loadScope(days, scope, gym) {
  const a = { p_days: days, p_scope: scope, p_gym: gym };
  const [d, heat] = await Promise.all([rpc('admin_metrics', a), rpc('admin_heat', a)]);
  return { ...d, heat };
}

/** Métricas de cada academia, uma chamada por vez. onStep devolve false para parar. */
export async function loadGyms(members, days, onStep = () => true) {
  const data = new Map();
  for (const [i, g] of members.entries()) {
    if (!onStep(i + 1)) return null;
    data.set(g.id, await loadScope(days, g.id ? 'gym' : 'none', g.id || null));
  }
  return onStep(members.length) ? data : null;
}

/** rows: linhas do relatório, cada uma com members (academias que soma). opts: { days, mode, full, share, left, all } */
export async function renderAdminPdf(app, rows, opts, onBack) {
  const shell = (inner, tools = '') => {
    app.classList.remove('side-collapsed');
    app.innerHTML = `<div class="admin-wrap"><header class="admin-top no-print"><button type="button" class="btn btn-sm btn-ghost" data-back>${icon('chevron')}${esc(t('xpdf.back'))}</button>${tools}</header>
      <main class="admin-main">${inner}</main></div>`;
    app.querySelector('[data-back]').addEventListener('click', onBack);
    window.scrollTo({ top: 0 });
  };
  const members = rows.flatMap((r) => r.members);
  shell(`<div class="center-state"><div style="display:grid;gap:12px;justify-items:center"><div class="spinner"></div><p class="muted num" data-prog></p></div></div>`);
  const prog = app.querySelector('[data-prog]');
  let data;
  try {
    await loadCatalog();
    data = await loadGyms(members, opts.days, (n) => { prog.textContent = t('xpdf.loading', { n, b: members.length }); return app.contains(prog); });
    if (!data) return; // a pessoa voltou antes de terminar
  } catch (x) {
    if (app.contains(prog)) shell(`<div class="card"><p class="muted">${esc(t(adminError(x)))}</p></div>`);
    return;
  }
  const sum = (r) => combine(r.members.map((g) => data.get(g.id)));
  const total = combine(members.map((g) => data.get(g.id)));
  const m = opts.mode, one = rows.length === 1;
  const names = rows.map(gymName).join(', ');
  const title = one ? gymName(rows[0]) : opts.all ? t('metrics.allGyms') : t('xpdf.nGyms', { n: rows.length });
  const foot = `<p class="pdf-foot">${esc(t('xpdf.foot', { d: fmt(new Date()) }))}</p>`;
  const det = { top: 15, share: opts.share };

  shell(`<p class="setting-hint no-print" style="margin-bottom:14px">${esc(t('pdf.printHint'))}</p><div class="pdf-doc">
    <section class="pdf-page rep">
      <div class="pdf-brand"><img src="icons/icon-192.png" alt="" width="32" height="32"><strong>Apex</strong></div>
      <h1>${esc(title)}</h1>
      <p class="pdf-meta">${esc(t('xpdf.title'))} · ${esc(day(total.from))} – ${esc(day(total.to))}</p>
      ${foot}
      ${!one && !opts.all ? `<p class="pdf-meta">${esc(names)}</p>` : ''}
      ${insightsHtml(total, opts.share)}
      ${kpiGrid(total, m)}
      ${one ? '' : `<h2>${esc(t('xpdf.compare'))}</h2>${gymsTable(rows, m)}`}
      ${opts.left ? `<p class="pdf-meta" style="margin-top:8px">${esc(t('xpdf.left', { n: opts.left, m: MIN_GROUP }))}</p>` : ''}
      <div class="m-grid">${coreBlocks(total, m)}${detailBlocks(total, m, det)}</div>
    </section>
    ${!one && opts.full ? rows.map((r) => { const d = sum(r); return `<section class="pdf-page rep rep-break">
      <h2 class="rep-h1">${esc(gymName(r))}</h2><p class="pdf-meta">${esc(day(d.from))} – ${esc(day(d.to))}</p>
      ${insightsHtml(d, opts.share)}${kpiGrid(d, m)}<div class="m-grid">${coreBlocks(d, m)}${detailBlocks(d, m, det)}</div></section>`; }).join('') : ''}
  </div>`, `<button type="button" class="btn btn-sm btn-primary" data-print>${icon('download')}${esc(t('pdf.save'))}</button>`);

  app.querySelectorAll('.pdf-page').forEach(pendingBox);

  app.querySelector('[data-print]').addEventListener('click', () => {
    const old = document.title;
    document.title = `Apex - ${t('xpdf.title')} - ${title} - ${total.to}`.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '');
    try { window.print(); } catch (e) { /* navegador sem impressão */ }
    setTimeout(() => { document.title = old; }, 1500);
  });
}
