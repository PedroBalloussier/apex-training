// Aba "Métricas" do admin: só números agregados, sem nomes de pessoas.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { loadCatalog, exerciseName } from '../data/catalog.js';
import { csv, download } from '../data/export-csv.js';
import { rpc, adminError } from './admin.js';
import { num, pct, kpiCard, kpiRatio, block, empty, bars, table, shortDate,
  funnelBlock, retentionBlock, weeklyBlock, goalWeekBlock, weekdaysBlock, hoursBlock, goalsBlock } from '../ui/metrics-view.js';

const KEY = 'apex:admin-metrics';
const MIN_GROUP = 10; // abaixo disto, a academia entra em "Outros" na versão para mostrar a terceiros
const state = (() => { const d = { days: 84, mode: 'abs', scope: 'all' }; try { return { ...d, ...JSON.parse(sessionStorage.getItem(KEY) || '{}') }; } catch (e) { return d; } })();
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* nada */ } };
let gymsKnown = [];
let run = 0;

const gymName = (g) => (g.id ? g.name : t('metrics.others'));
const seg = (name, opts, value) => `<div class="seg" role="group" data-m="${name}" aria-label="${esc(t('metrics.' + name))}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value)}">${esc(l)}</button>`).join('')}</div>`;

export async function tabMetrics(box, ctx) {
  const id = ++run;
  if (!box.querySelector('[data-mbody]')) box.innerHTML = '<div data-mbody class="m-wrap"><div class="spinner"></div></div>';
  else box.firstElementChild.classList.add('m-loading');
  let d;
  const isGym = !['all', 'none'].includes(state.scope);
  try {
    [d] = await Promise.all([rpc('admin_metrics', { p_days: Number(state.days), p_scope: isGym ? 'gym' : state.scope, p_gym: isGym ? state.scope : null }), loadCatalog()]);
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
  const m = state.mode, k = d.kpi, lang = getLanguage();
  const evHint = d.events_since ? t('metrics.since', { d: shortDate(d.events_since) }) : t('metrics.noEvents');
  const ex = (list) => list.map((r) => ({ label: exerciseName(r.id, lang), n: r.n }));
  box.innerHTML = `<div data-mbody class="m-wrap">
    <div class="m-filters">
      ${seg('period', [[28, t('metrics.w4')], [84, t('metrics.w12')], [182, t('metrics.w26')]], state.days)}
      <select class="input" data-gym aria-label="${esc(t('metrics.gym'))}">
        <option value="all">${esc(t('metrics.allGyms'))}</option>
        ${d.gyms.map((g) => { const v = g.id || 'none'; return `<option value="${esc(v)}" ${state.scope === v ? 'selected' : ''}>${esc(gymName(g))} (${g.accounts})</option>`; }).join('')}
      </select>
      ${seg('mode', [['abs', t('metrics.abs')], ['pct', '%']], m)}
      <span class="m-filters-end"><button type="button" class="btn btn-sm" data-export>${icon('download')}${esc(t('metrics.export'))}</button>
      <button type="button" class="btn btn-sm btn-primary" data-present>${icon('chart')}${esc(t('metrics.demoBtn'))}</button></span>
    </div>

    <div class="kpis admin-kpis">
      ${kpiRatio(t('metrics.kGoal'), k.goal_met, k.goal_base, m, t('metrics.kGoalHint'), t('metrics.personWeeks'))}
      ${kpiRatio(t('metrics.kAdh'), k.adh_done, k.adh_base, m, t('metrics.kAdhHint'), t('metrics.planned'))}
      ${kpiRatio(t('metrics.kTrained'), k.trained, k.accounts, m, t('metrics.kTrainedHint'), t('metrics.accounts'))}
      ${kpiRatio(t('metrics.kIdle'), k.idle, k.idle_base, m, t('metrics.kIdleHint'), t('metrics.whoTrained'))}
      ${kpiCard(t('metrics.kPres'), num(k.presences), t('metrics.kPresHint'))}
      ${kpiCard(t('metrics.kSign'), num(k.signups), t('metrics.inPeriod'))}
      ${k.starts ? kpiRatio(t('metrics.kDisc'), Math.min(k.discards, k.starts), k.starts, m, '', t('metrics.started')) : kpiCard(t('metrics.kDisc'), '—', evHint)}
      ${kpiRatio(t('metrics.kConsent'), k.consent_yes, k.accounts, m, t('metrics.kConsentHint'), t('metrics.accounts'))}
    </div>

    <div class="m-grid">
      ${weeklyBlock(d)}${goalWeekBlock(d, m)}
      ${funnelBlock(d, m)}${retentionBlock(d, m)}
      ${block(t('metrics.featTitle'), t('metrics.featHint') + ' ' + evHint, k.opened
        ? bars([...d.features].sort((a, b) => b.n - a.n).map((f) => ({ label: t('nav.' + f.k), n: f.n, base: k.opened })), m) : empty(t('metrics.waiting')))}
      ${goalsBlock(d, m)}
      ${weekdaysBlock(d, m)}
      ${block(t('metrics.hoursTitle'), t('metrics.hoursHint') + ' ' + evHint, d.hours.some(Boolean) ? hoursBody(d) : empty(t('metrics.waiting')))}
      ${block(t('metrics.exTitle'), t('metrics.exHint'), bars(ex(d.exercises), m))}
      ${block(t('metrics.swapTitle'), t('metrics.swapHint') + ' ' + evHint, d.swaps.length ? bars(ex(d.swaps), m) : empty(t('metrics.waiting')))}
      ${block(t('metrics.vidTitle'), evHint, d.videos.length ? bars(ex(d.videos), m) : empty(t('metrics.waiting')))}
    </div>

    ${block(t('metrics.gymsTitle'), t('metrics.gymsHint'), table(
      [t('metrics.gym'), t('metrics.accountsH'), t('metrics.kTrained'), t('metrics.kPres'), t('metrics.kGoal')],
      d.gyms.map((g) => [gymName(g), num(g.accounts), m === 'pct' ? pct(g.trained, g.accounts) : num(g.trained), num(g.presences),
        g.base ? (m === 'pct' ? pct(g.met, g.base) : `${num(g.met)}/${num(g.base)}`) : '—'])),
      'm-wide')}
    ${d.gyms.filter((g) => g.id).length > 1 ? `<button type="button" class="btn btn-sm" data-merge style="justify-self:start">${icon('link')}${esc(t('metrics.merge'))}</button>` : ''}
    <p class="setting-hint">${esc(t('metrics.foot'))}</p>
  </div>`;

  box.querySelectorAll('[data-m] button').forEach((b) => b.addEventListener('click', () => {
    const name = b.closest('[data-m]').dataset.m;
    if (name === 'mode') { state.mode = b.dataset.v; keep(); draw(box, d, ctx); return; }
    state.days = Number(b.dataset.v); keep(); tabMetrics(box, ctx);
  }));
  box.querySelector('[data-gym]').addEventListener('change', (e) => { state.scope = e.target.value; keep(); tabMetrics(box, ctx); });
  box.querySelector('[data-export]').addEventListener('click', () => exportSheet(d));
  box.querySelector('[data-present]').addEventListener('click', () => ctx.present());
  box.querySelector('[data-merge]')?.addEventListener('click', () => mergeSheet(d, box, ctx));
}
function hoursBody(d) { const h = document.createElement('div'); h.innerHTML = hoursBlock(d); return h.querySelector('.m-cols').outerHTML; }

/* ---------- Exportar ---------- */
const add = (a, b) => { ['accounts', 'trained', 'presences', 'met', 'base'].forEach((x) => { a[x] += b[x]; }); return a; };
/** Junta em "Outros" as academias pequenas (os números de uma academia com 1 pessoa identificam a pessoa). */
export function groupSmall(gyms, min = MIN_GROUP) {
  const others = { id: null, accounts: 0, trained: 0, presences: 0, met: 0, base: 0 };
  const big = gyms.filter((g) => { if (g.id && g.accounts >= min) return true; add(others, g); return false; });
  return others.accounts ? [...big, others] : big;
}

function exportSheet(d) {
  openSheet({
    title: t('metrics.export'),
    content: `<p class="muted">${esc(t('metrics.exportText', { d: d.days / 7 }))}</p><div class="sheet-list">
      <button type="button" class="btn btn-block" data-x="full">${icon('download')}${esc(t('metrics.xFull'))}</button>
      <button type="button" class="btn btn-block" data-x="share">${icon('download')}${esc(t('metrics.xShare'))}</button>
      <p class="setting-hint">${esc(t('metrics.xShareHint', { n: MIN_GROUP }))}</p>
      <button type="button" class="btn btn-block" data-x="daily">${icon('download')}${esc(t('metrics.xDaily'))}</button></div>`,
    onMount(sheet, close) {
      sheet.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        const lang = getLanguage(), kind = b.dataset.x;
        try {
          if (kind === 'daily') {
            const rows = await rpc('admin_metrics_daily', { p_days: d.days });
            download(csv([[t('csv.date'), t('metrics.gym'), t('metrics.metric'), t('metrics.value')], ...rows.map((r) => [r.day, r.gym || t('metrics.others'), r.metric, r.value])], lang), `apex-resumo-diario-${d.to}.csv`);
          } else {
            const list = kind === 'share' ? groupSmall(d.gyms) : d.gyms;
            const p = (n, base) => (base ? Math.round((n / base) * 1000) / 10 : null);
            download(csv([[t('metrics.gym'), t('metrics.accountsH'), t('metrics.kTrained'), t('metrics.kTrained') + ' %', t('metrics.kPres'), t('metrics.goalWeeks'), t('metrics.baseWeeks'), t('metrics.kGoal') + ' %'],
              ...list.map((g) => [gymName(g), g.accounts, g.trained, p(g.trained, g.accounts), g.presences, g.met, g.base, p(g.met, g.base)])], lang), `apex-academias-${kind === 'share' ? 'para-mostrar-' : ''}${d.to}.csv`);
          }
          close(); toast(t('metrics.exported'), 'download');
        } catch (x) { b.disabled = false; toast(t(adminError(x)), 'info'); }
      }));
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
