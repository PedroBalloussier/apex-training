// Aba "Métricas" do admin: só números agregados, sem nomes de pessoas.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { loadCatalog } from '../data/catalog.js';
import { csv, download } from '../data/export-csv.js';
import { rpc, adminError, renderAdmin } from './admin.js';
import { renderAdminPdf, loadGyms, loadScope } from './admin-pdf.js';
import { bindHeat } from '../ui/heat-view.js';
import { block } from '../ui/metrics-view.js';
import { kpiGrid, coreBlocks, detailBlocks, gymsTable, gymName, shareable, insightsHtml, combine, kpiCsv, MIN_GROUP } from '../ui/admin-blocks.js';

const KEY = 'apex:admin-metrics';
const state = (() => { const d = { days: 84, mode: 'abs', scope: 'all' }; try { return { ...d, ...JSON.parse(sessionStorage.getItem(KEY) || '{}') }; } catch (e) { return d; } })();
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* nada */ } };
let gymsKnown = [];
const heatSt = { day: '' };
let run = 0;

const seg = (name, opts, value) => `<div class="seg" role="group" data-m="${name}" aria-label="${esc(t('metrics.' + name))}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value)}">${esc(l)}</button>`).join('')}</div>`;

export async function tabMetrics(box, ctx) {
  const id = ++run;
  if (!box.querySelector('[data-mbody]')) box.innerHTML = '<div data-mbody class="m-wrap"><div class="spinner"></div></div>';
  else box.firstElementChild.classList.add('m-loading');
  let d;
  const isGym = !['all', 'none'].includes(state.scope);
  try {
    [d] = await Promise.all([loadScope(Number(state.days), isGym ? 'gym' : state.scope, isGym ? state.scope : null), loadCatalog()]);
  } catch (x) {
    if (id === run) box.innerHTML = `<p class="muted">${esc(t(adminError(x)))}</p>`;
    return;
  }
  if (id !== run || ctx.tab !== 'metrics') return;
  gymsKnown = d.gyms;
  // Academia juntada a outra: volta para todas
  if (isGym && !gymsKnown.some((g) => g.id === state.scope)) { state.scope = 'all'; keep(); return tabMetrics(box, ctx); }
  draw(box, d, ctx);
}

function draw(box, d, ctx) {
  const m = state.mode;
  box.innerHTML = `<div data-mbody class="m-wrap">
    <div class="m-filters">
      ${seg('period', [[28, t('metrics.w4')], [84, t('metrics.w12')], [182, t('metrics.w26')]], state.days)}
      <select class="input" data-gym aria-label="${esc(t('metrics.gym'))}">
        <option value="all">${esc(t('metrics.allGyms'))}</option>
        ${d.gyms.map((g) => { const v = g.id || 'none'; return `<option value="${esc(v)}" ${state.scope === v ? 'selected' : ''}>${esc(gymName(g))} (${g.accounts})${g.test ? ' · ' + esc(t('xpdf.testTag')) : ''}</option>`; }).join('')}
      </select>
      ${seg('mode', [['abs', t('metrics.abs')], ['pct', '%']], m)}
      <span class="m-filters-end"><button type="button" class="btn btn-sm" data-export>${icon('download')}${esc(t('metrics.export'))}</button>
      <button type="button" class="btn btn-sm btn-primary" data-present>${icon('chart')}${esc(t('metrics.demoBtn'))}</button></span>
    </div>

    ${insightsHtml(d)}
    ${kpiGrid(d, m)}
    <div class="m-grid">${coreBlocks(d, m)}${detailBlocks(d, m, { day: heatSt.day, tools: true })}</div>

    ${block(t('metrics.gymsTitle'), t('metrics.gymsHint'), gymsTable(d.gyms, m), 'm-wide')}
    ${d.gyms.some((g) => g.id) ? `<button type="button" class="btn btn-sm" data-zones style="justify-self:start">${icon('timer')}${esc(t('heatmap.zones'))}</button>` : ''}
    ${d.gyms.filter((g) => g.id).length > 1 ? `<button type="button" class="btn btn-sm" data-merge style="justify-self:start">${icon('link')}${esc(t('metrics.merge'))}</button>` : ''}
    <p class="setting-hint">${esc(t('metrics.foot'))}</p>
  </div>`;

  box.querySelectorAll('[data-m] button').forEach((b) => b.addEventListener('click', () => {
    const name = b.closest('[data-m]').dataset.m;
    if (name === 'mode') { state.mode = b.dataset.v; keep(); draw(box, d, ctx); return; }
    state.days = Number(b.dataset.v); keep(); tabMetrics(box, ctx);
  }));
  box.querySelector('[data-gym]').addEventListener('change', (e) => { state.scope = e.target.value; keep(); tabMetrics(box, ctx); });
  box.querySelector('[data-export]').addEventListener('click', () => exportSheet(d, box.closest('#app')));
  bindHeat(box, d.heat, m, heatSt);
  box.querySelector('[data-zones]')?.addEventListener('click', () => zoneSheet(d, box, ctx));
  box.querySelector('[data-present]').addEventListener('click', () => ctx.present());
  box.querySelector('[data-merge]')?.addEventListener('click', () => mergeSheet(d, box, ctx));
}
/* ---------- Exportar: PDF ou CSV, com uma, várias ou todas as academias ---------- */
function exportSheet(d, app) {
  const val = (g) => g.id || 'none';
  const only = state.scope !== 'all';
  const on = (g) => (only ? val(g) === state.scope : !g.test);
  openSheet({
    title: t('metrics.export'),
    content: `<p class="muted">${esc(t('xpdf.text', { d: d.days / 7 }))}</p><form class="form" novalidate>
      <div class="field"><span class="label">${esc(t('xpdf.format'))}</span><div class="chips"><label class="x-opt"><input type="radio" name="f" value="pdf" checked>PDF</label><label class="x-opt"><input type="radio" name="f" value="csv">CSV</label></div></div>
      <div class="field"><span class="label">${esc(t('xpdf.which'))}</span>
        <label class="x-opt"><input type="checkbox" data-all><strong>${esc(t('metrics.allGyms'))}</strong></label>
        <div class="x-list">${d.gyms.map((g) => `<label class="x-opt"><input type="checkbox" data-g="${esc(val(g))}" ${on(g) ? 'checked' : ''}><span>${esc(gymName(g))}${g.test ? ` <small class="muted">${esc(t('xpdf.testTag'))}</small>` : ''}</span><small class="muted num">${g.accounts}</small></label>`).join('')}</div></div>
      <div class="field" data-pdfonly><span class="label">${esc(t('xpdf.content'))}</span><div class="chips"><label class="x-opt"><input type="radio" name="c" value="full" checked>${esc(t('xpdf.full'))}</label><label class="x-opt"><input type="radio" name="c" value="sum">${esc(t('xpdf.sum'))}</label></div></div>
      <label class="toggle-row"><span><strong>${esc(t('xpdf.share'))}</strong><span class="setting-hint">${esc(t('xpdf.shareHint', { n: MIN_GROUP }))}</span></span><input type="checkbox" name="share"></label>
      <div class="form-error" hidden></div>
      <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-daily>${esc(t('metrics.xDaily'))}</button><button type="submit" class="btn btn-primary">${icon('download')}${esc(t('metrics.export'))}</button></div></form>`,
    onMount(sheet, close) {
      const f = sheet.querySelector('form'), all = f.querySelector('[data-all]'), boxes = [...f.querySelectorAll('[data-g]')], err = f.querySelector('.form-error');
      // "Todas" = todas as reais; a academia de teste só entra se for marcada
      const real = boxes.filter((b) => !d.gyms.find((g) => val(g) === b.dataset.g).test);
      const sync = () => { const n = real.filter((b) => b.checked).length; all.checked = n === real.length; all.indeterminate = n > 0 && n < real.length; err.hidden = true;
        f.querySelector('[data-pdfonly]').hidden = f.f.value !== 'pdf' || boxes.filter((b) => b.checked).length < 2; };
      all.addEventListener('change', () => { real.forEach((b) => { b.checked = all.checked; }); if (!all.checked) boxes.forEach((b) => { b.checked = false; }); sync(); });
      f.addEventListener('change', (e) => { if (e.target !== all) sync(); });
      sync();
      const fail = (k, v) => { err.textContent = t(k, v); err.hidden = false; };
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const picked = d.gyms.filter((g) => boxes.find((b) => b.dataset.g === val(g)).checked);
        if (!picked.length) return fail('xpdf.errNone');
        const sh = f.share.checked ? shareable(picked) : { rows: picked.map((g) => ({ ...g, members: [g] })), left: 0 };
        if (!sh.rows.length) return fail('xpdf.errSmall', { n: MIN_GROUP });
        if (f.f.value === 'csv') {
          const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
          try {
            const data = await loadGyms(sh.rows.flatMap((r) => r.members), d.days);
            const rows = kpiCsv(sh.rows.map((g) => ({ g, d: combine(g.members.map((x) => data.get(x.id))) })));
            download(csv(rows, getLanguage()), `apex-academias-${f.share.checked ? 'para-mostrar-' : ''}${d.to}.csv`);
            close(); toast(t('metrics.exported'), 'download');
          } catch (x) { btn.disabled = false; fail(adminError(x)); }
          return;
        }
        close();
        renderAdminPdf(app, sh.rows, { days: d.days, mode: state.mode, full: f.c.value === 'full', left: sh.left, share: f.share.checked, all: all.checked && picked.length === real.length }, () => renderAdmin(app));
      });
      f.querySelector('[data-daily]').addEventListener('click', async (e) => {
        e.target.disabled = true;
        try {
          const rows = await rpc('admin_metrics_daily', { p_days: d.days });
          download(csv([[t('csv.date'), t('metrics.gym'), t('metrics.metric'), t('metrics.value')], ...rows.map((r) => [r.day, r.gym || t('metrics.others'), r.metric, r.value])], getLanguage()), `apex-resumo-diario-${d.to}.csv`);
          close(); toast(t('metrics.exported'), 'download');
        } catch (x) { e.target.disabled = false; toast(t(adminError(x)), 'info'); }
      });
    }
  });
}

/* ---------- Fuso de cada academia ---------- */
const ZONES = ['America/Sao_Paulo', 'America/Noronha', 'America/Manaus', 'America/Rio_Branco', 'Europe/Lisbon', 'Atlantic/Azores'];
function zoneSheet(d, box, ctx) {
  const list = d.gyms.filter((g) => g.id);
  openSheet({
    title: t('heatmap.zones'),
    content: `<p class="muted">${esc(t('heatmap.zonesText'))}</p><form class="form" novalidate>
      ${list.map((g, i) => `<div class="field"><label for="z-${i}">${esc(g.name)}</label><select class="input" id="z-${i}" data-z="${esc(g.id)}">${ZONES.map((z) => `<option value="${z}" ${d.heat.zones[g.id] === z ? 'selected' : ''}>${esc(t('heatmap.zone.' + z.split('/')[1]))}</option>`).join('')}</select></div>`).join('')}
      <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button><button type="submit" class="btn btn-primary">${esc(t('heatmap.save'))}</button></div></form>`,
    onMount(sheet, close) {
      const f = sheet.querySelector('form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const ok = f.querySelector('[type="submit"]'); ok.disabled = true;
        try {
          for (const s of f.querySelectorAll('[data-z]')) if (s.value !== d.heat.zones[s.dataset.z]) await rpc('admin_gym_tz', { p_gym: s.dataset.z, p_tz: s.value });
          close(); toast(t('heatmap.saved'), 'check'); tabMetrics(box, ctx);
        } catch (x) { ok.disabled = false; toast(t(adminError(x)), 'info'); }
      });
    }
  });
}

/* ---------- Juntar academias ---------- */
function mergeSheet(d, box, ctx) {
  const opts = d.gyms.filter((g) => g.id).map((g) => `<option value="${esc(g.id)}">${esc(g.name)} (${g.accounts})</option>`).join('');
  openSheet({
    title: t('metrics.merge'),
    content: `<p class="muted">${esc(t('metrics.mergeText'))}</p><form class="form" novalidate>
      <div class="field"><label for="g-from">${esc(t('metrics.mergeFrom'))}</label><select class="input" id="g-from" name="from"><option value=""></option>${opts}</select></div>
      <div class="field"><label for="g-into">${esc(t('metrics.mergeInto'))}</label><select class="input" id="g-into" name="into"><option value=""></option>${opts}</select></div>
      <p class="setting-hint">${esc(t('metrics.mergeWarn'))}</p>
      <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
      <button type="submit" class="btn btn-primary" disabled>${esc(t('metrics.mergeOk'))}</button></div></form>`,
    onMount(sheet, close) {
      const f = sheet.querySelector('form'), ok = f.querySelector('[type="submit"]');
      f.addEventListener('change', () => { ok.disabled = !f.from.value || !f.into.value || f.from.value === f.into.value; });
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); if (ok.disabled) return; ok.disabled = true;
        try { await rpc('admin_gym_merge', { p_from: f.from.value, p_into: f.into.value }); close(); toast(t('metrics.merged')); tabMetrics(box, ctx); }
        catch (x) { ok.disabled = false; toast(t(adminError(x)), 'info'); }
      });
    }
  });
}
