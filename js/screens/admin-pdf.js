// PDF das métricas do admin: uma, várias ou todas as academias. Só números agregados, sem nomes de pessoas.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { loadCatalog } from '../data/catalog.js';
import { rpc, adminError } from './admin.js';
import { kpiGrid, coreBlocks, detailBlocks, gymsTable, gymName, combine, MIN_GROUP } from '../ui/admin-blocks.js';

const fmt = (d) => new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
const day = (iso) => fmt(new Date(iso + 'T12:00:00'));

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
  const data = new Map();
  try {
    await loadCatalog();
    for (const [i, g] of members.entries()) {
      prog.textContent = t('xpdf.loading', { n: i + 1, b: members.length });
      data.set(g.id, await rpc('admin_metrics', { p_days: opts.days, p_scope: g.id ? 'gym' : 'none', p_gym: g.id || null }));
      if (!app.contains(prog)) return; // a pessoa voltou antes de terminar
    }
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
  const single = one && opts.full;

  shell(`<p class="setting-hint no-print" style="margin-bottom:14px">${esc(t('pdf.printHint'))}</p><div class="pdf-doc">
    <section class="pdf-page rep">
      <div class="pdf-brand"><img src="icons/icon-192.png" alt="" width="32" height="32"><strong>Apex</strong></div>
      <h1>${esc(title)}</h1>
      <p class="pdf-meta">${esc(t('xpdf.title'))} · ${esc(day(total.from))} – ${esc(day(total.to))}</p>
      ${foot}
      ${!one && !opts.all ? `<p class="pdf-meta">${esc(names)}</p>` : ''}
      ${kpiGrid(total, m)}
      ${one ? '' : `<h2>${esc(t('xpdf.compare'))}</h2>${gymsTable(rows, m)}`}
      ${opts.left ? `<p class="pdf-meta" style="margin-top:8px">${esc(t('xpdf.left', { n: opts.left, m: MIN_GROUP }))}</p>` : ''}
      <div class="m-grid">${coreBlocks(total, m)}${single ? detailBlocks(total, m) : ''}</div>
    </section>
    ${!one && opts.full ? rows.map((r) => { const d = sum(r); return `<section class="pdf-page rep rep-break">
      <h2 class="rep-h1">${esc(gymName(r))}</h2><p class="pdf-meta">${esc(day(d.from))} – ${esc(day(d.to))}</p>
      ${kpiGrid(d, m)}<div class="m-grid">${coreBlocks(d, m)}${detailBlocks(d, m)}</div></section>`; }).join('') : ''}
  </div>`, `<button type="button" class="btn btn-sm btn-primary" data-print>${icon('download')}${esc(t('pdf.save'))}</button>`);

  // Blocos vazios só gastam papel: saem e viram uma linha antes dos gráficos
  app.querySelectorAll('.pdf-page').forEach((p) => {
    const none = [...p.querySelectorAll('.m-grid > .m-block')].filter((b) => !b.querySelector('.m-bar, .m-cols'));
    if (!none.length) return;
    const line = document.createElement('p');
    line.className = 'pdf-meta rep-none';
    line.textContent = t('xpdf.none', { l: none.map((b) => b.querySelector('h3').textContent).join(', ') });
    none.forEach((b) => b.remove());
    p.querySelector('.m-grid').before(line);
  });

  app.querySelector('[data-print]').addEventListener('click', () => {
    const old = document.title;
    document.title = `Apex - ${t('xpdf.title')} - ${title} - ${total.to}`.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '');
    try { window.print(); } catch (e) { /* navegador sem impressão */ }
    setTimeout(() => { document.title = old; }, 1500);
  });
}
