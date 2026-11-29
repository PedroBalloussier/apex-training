// Meus planos: o plano ativo, planos guardados e ciclos anteriores.
// Ações: usar, renomear, duplicar e apagar.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { listPlans, getActivePlan, useListedPlan, duplicatePlan, deletePlan, workoutCountsByPlan } from '../data/account.js';
import { planTitle } from '../data/labels.js';
import { openRenameSheet } from '../ui/plan-name.js';
import { startBuilder } from './builder.js';

function fmtDate(iso, lang) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function statusOf(row, count) {
  if (row.status === 'active') return 'active';
  if (row.data && row.data.savedOnly && !count) return 'saved';
  return 'past';
}

function card(row, count, lang) {
  const p = row.data || {};
  const st = statusOf(row, count);
  const when = st === 'active' ? t('plans.since', { d: fmtDate(row.started_at, lang) })
    : st === 'saved' ? t('plans.savedOn', { d: fmtDate(row.created_at, lang) })
    : t('plans.usedFrom', { a: fmtDate(row.started_at, lang), b: fmtDate(row.ended_at, lang) });
  return `
    <article class="card plan-card ${st === 'active' ? 'is-active' : ''}" data-id="${esc(row.id)}">
      <div class="plan-card-head">
        <div class="plan-card-title">
          <h2>${esc(planTitle(p))}</h2>
          <span class="muted plan-card-when">${esc(when)}</span>
        </div>
        <span class="chip ${st === 'active' ? 'chip-accent' : ''}">${esc(t('plans.status.' + st))}</span>
      </div>
      <div class="plan-meta">
        ${p.goal ? `<span class="chip">${esc(t('goals.' + p.goal))}</span>` : ''}
        ${p.daysPerWeek ? `<span class="chip">${esc(t('results.perWeek', { d: p.daysPerWeek }))}</span>` : ''}
        ${p.custom ? '' : `<span class="chip">${esc(t('splits.' + p.split))}</span>`}
        <span class="chip num">${esc(t('plans.workouts', { n: count || 0 }))}</span>
      </div>
      <div class="plan-card-actions">
        ${st === 'active'
          ? `<a class="btn btn-sm btn-primary" href="#plano">${icon('plan')}${esc(t('plans.open'))}</a>`
          : `<button type="button" class="btn btn-sm btn-primary" data-use>${icon('check')}${esc(t('plans.use'))}</button>`}
        <button type="button" class="btn btn-sm" data-rename>${icon('pencil')}${esc(t('plans.rename'))}</button>
        <button type="button" class="btn btn-sm" data-dup>${icon('copy')}${esc(t('plans.duplicate'))}</button>
        ${st === 'active' ? '' : `<button type="button" class="btn btn-sm btn-ghost danger-text" data-del aria-label="${esc(t('plans.delete'))}">${icon('trash')}${esc(t('plans.delete'))}</button>`}
      </div>
    </article>`;
}

function confirmSheet({ title, text, ok, danger, onOk }) {
  openSheet({
    title,
    content: `<p class="muted">${esc(text)}</p><div class="sheet-actions">
      <button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
      <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(ok)}</button></div>`,
    onMount(sheet, close) {
      sheet.querySelector('[data-ok]').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        try { await onOk(); close(); } catch (err) { e.currentTarget.disabled = false; toast(t('auth.errGeneric'), 'info'); }
      });
    }
  });
}

export default {
  async render(el) {
    const lang = getLanguage();
    el.innerHTML = '<div class="center-state"><div class="spinner"></div></div>';
    const [rows, counts] = await Promise.all([listPlans(), workoutCountsByPlan()]);
    const active = rows.filter((r) => r.status === 'active');
    const saved = rows.filter((r) => r.status !== 'active' && statusOf(r, counts[r.id]) === 'saved');
    const past = rows.filter((r) => r.status !== 'active' && statusOf(r, counts[r.id]) === 'past');
    const section = (key, list) => (list.length ? `
      <span class="eyebrow plans-eyebrow">${esc(t('plans.section.' + key))}</span>
      <div class="plans-list">${list.map((r) => card(r, counts[r.id], lang)).join('')}</div>` : '');

    el.innerHTML = `
      <section class="screen">
        <a class="btn btn-sm btn-ghost back-link" href="#plano">${icon('chevron')}${esc(t('nav.plan'))}</a>
        <header class="screen-head">
          <span class="eyebrow">${esc(t('plan.eyebrow'))}</span>
          <h1>${esc(t('nav.plans'))}</h1>
          <p class="muted">${esc(t('plans.subtitle'))}</p>
          <div class="plan-head-actions">
            <button type="button" class="btn btn-sm btn-primary" data-new>${icon('plus')}${esc(t('plans.create'))}</button>
            <a class="btn btn-sm" href="#triagem">${icon('sparkle')}${esc(t('plans.triage'))}</a>
          </div>
        </header>
        ${rows.length ? '' : `<div class="card"><div class="empty"><div class="empty-icon">${icon('plan')}</div><p>${esc(t('plans.empty'))}</p></div></div>`}
        ${section('active', active)}
        ${section('saved', saved)}
        ${section('past', past)}
      </section>`;

    const rerender = () => this.render(el);
    const rowOf = (node) => rows.find((r) => r.id === node.closest('[data-id]').dataset.id);
    el.querySelector('[data-new]').addEventListener('click', () => startBuilder());

    el.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => openRenameSheet(rowOf(b), rerender)));

    el.querySelectorAll('[data-dup]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await duplicatePlan(rowOf(b), { title: planTitle(rowOf(b).data), tag: t('plans.copyTag') }); toast(t('plans.duplicated'), 'check'); rerender(); }
      catch (e) { b.disabled = false; toast(t('auth.errGeneric'), 'info'); }
    }));

    el.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => {
      const row = rowOf(b);
      const go = async () => { await useListedPlan(row); toast(t('plans.activated'), 'check'); location.hash = '#plano'; };
      if (!getActivePlan()) { b.disabled = true; go().catch(() => { b.disabled = false; toast(t('auth.errGeneric'), 'info'); }); return; }
      confirmSheet({ title: t('plans.useTitle'), text: t('plans.useText', { name: planTitle(row.data) }), ok: t('plans.use'), onOk: go });
    }));

    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      const row = rowOf(b);
      const used = statusOf(row, counts[row.id]) === 'past';
      confirmSheet({
        title: t('plans.deleteTitle'), danger: true, ok: t('plans.delete'),
        text: used ? t('plans.deleteTextUsed', { name: planTitle(row.data) }) : t('plans.deleteText', { name: planTitle(row.data) }),
        onOk: async () => { await deletePlan(row); toast(t('plans.deleted'), 'trash'); rerender(); }
      });
    }));
  }
};
