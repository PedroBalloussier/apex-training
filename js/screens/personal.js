// Área do personal: cadastro (pedido), painel de alunos com alertas, página de cada aluno e modelos.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { getAccess, isPersonal, feature, getProfile, enterCoachEdit, refreshAccess, getCoachEdit } from '../data/account.js';
import {
  applyPersonal, listStudents, studentData, studentSettings, removeStudent, setStudentPlan,
  listTemplates, deleteTemplate, renameTemplate, personalLink, coachError, addComment, inviteStudent
} from '../data/coaching.js';
import { loadCatalog, exerciseName, getExercise } from '../data/catalog.js';
import { dayLabel, planTitle } from '../data/labels.js';
import { personAvatar, shareOrCopy, cleanTarget, handle } from '../ui/people.js';
import { ID_RE } from '../data/social.js';
import { commentsCard, bindComments, targetLabel } from '../ui/comments.js';
import { chatCard, bindChat } from '../ui/chat.js';
import { weekStrip } from './plan.js';
import { startBuilder } from './builder.js';
import { formatDuration } from '../utils/units.js';
import { demoActive } from '../data/demo.js';

const DAY = 864e5;
const lang = () => getLanguage();
const fmtDate = (iso, opts = { day: '2-digit', month: 'short' }) => new Intl.DateTimeFormat(lang() === 'en' ? 'en-GB' : 'pt-BR', opts).format(new Date(iso));
const daysSince = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : null);
const head = (title, sub, eyebrow = t('personal.eyebrow')) => `<header class="screen-head"><span class="eyebrow">${esc(eyebrow)}</span>
  <h1>${esc(title)}</h1>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}</header>`;

/** Alertas a partir do resumo do aluno. */
function alertsFor(s) {
  const out = [];
  if (!s.plan_name) out.push({ k: 'noPlan', lvl: 'warn' });
  if (s.share_workouts) {
    const d = daysSince(s.last_workout);
    if (d === null) out.push({ k: 'neverTrained', lvl: 'warn' });
    else if (d >= 5) out.push({ k: 'absent', p: { n: d }, lvl: d >= 10 ? 'bad' : 'warn' });
    if (s.days_per_week && s.workouts_28d != null) {
      const pct = Math.round((s.workouts_28d / (s.days_per_week * 4)) * 100);
      if (pct < 60 && d !== null) out.push({ k: 'lowAdherence', p: { p: Math.min(pct, 100) }, lvl: 'warn' });
    }
  } else out.push({ k: 'noShare', lvl: 'info' });
  if (s.plan_started && s.cycle_weeks) {
    const left = Math.ceil((new Date(s.plan_started).getTime() + s.cycle_weeks * 7 * DAY - Date.now()) / DAY);
    if (left <= 7) out.push({ k: left <= 0 ? 'cycleOver' : 'cycleEnding', p: { n: Math.max(0, left) }, lvl: 'info' });
  }
  if (s.unread) out.push({ k: 'messages', p: { n: s.unread }, lvl: 'info' });
  return out;
}
const alertChip = (a) => `<span class="alert-chip a-${a.lvl}">${esc(t('personal.alert.' + a.k, a.p))}</span>`;

/* ---------- Pedido para ser personal ---------- */
function applyView(el) {
  const acc = getAccess();
  const p = acc.personal;
  const prof = getProfile() || {};
  if (!feature('personal')) {
    el.innerHTML = `<section class="screen">${head(t('personal.title'), '')}<div class="card"><div class="empty"><div class="empty-icon">${icon('whistle')}</div><h3>${esc(t('personal.off'))}</h3></div></div></section>`;
    return;
  }
  let status = '';
  if (p && p.status === 'pending') status = `<div class="card status-card s-pending"><div class="card-title">${icon('timer')}<h2>${esc(t('personal.pendingTitle'))}</h2></div><p class="muted">${esc(t('personal.pendingText'))}</p></div>`;
  if (p && p.status === 'rejected') status = `<div class="card status-card s-bad"><div class="card-title">${icon('info')}<h2>${esc(t('personal.rejectedTitle'))}</h2></div>${p.reason ? `<p class="muted">${esc(t('admin.reason'))}: ${esc(p.reason)}</p>` : ''}<p class="muted">${esc(t('personal.rejectedText'))}</p></div>`;
  if (p && p.status === 'revoked') {
    el.innerHTML = `<section class="screen">${head(t('personal.title'), '')}<div class="card status-card s-bad"><div class="card-title">${icon('info')}<h2>${esc(t('personal.revokedTitle'))}</h2></div>${p.reason ? `<p class="muted">${esc(p.reason)}</p>` : ''}</div></section>`;
    return;
  }
  const closed = !feature('personal_signup');
  el.innerHTML = `<section class="screen wizard">
    ${head(t('personal.applyTitle'), t('personal.applyText'))}
    ${status}
    ${closed ? `<div class="card"><p class="muted">${esc(t('personal.errClosed'))}</p></div>` : `
    <div class="card"><form class="form" novalidate>
      <div class="field"><label for="pp-name">${esc(t('personal.fullName'))}</label>
        <input class="input" id="pp-name" name="fullName" maxlength="80" value="${esc((p && p.full_name) || prof.name || '')}"></div>
      <div class="form-row">
        <div class="field"><label for="pp-country">${esc(t('personal.countryLabel'))}</label>
          <select class="input" id="pp-country" name="country">${['BR', 'PT', 'OTHER'].map((c) => `<option value="${c}">${esc(t('personal.country.' + c))}</option>`).join('')}</select></div>
        <div class="field"><label for="pp-reg">${esc(t('personal.registry'))}</label>
          <input class="input" id="pp-reg" name="registry" maxlength="40" placeholder="${esc(t('personal.registryPh'))}"></div>
      </div>
      <div class="field"><label for="pp-spec">${esc(t('personal.specialties'))}</label>
        <input class="input" id="pp-spec" name="specialties" maxlength="200" placeholder="${esc(t('personal.specialtiesPh'))}"></div>
      <div class="field"><label for="pp-bio">${esc(t('personal.bio'))}</label>
        <textarea class="input textarea" id="pp-bio" name="bio" rows="3" maxlength="400"></textarea></div>
      <div class="field"><label for="pp-proof">${esc(t('personal.proof'))} <span class="muted">(${esc(t('personal.optional'))})</span></label>
        <input class="input" id="pp-proof" name="proof" maxlength="300" placeholder="${esc(t('personal.proofPh'))}">
        <span class="setting-hint">${esc(t('personal.proofHint'))}</span></div>
      <div class="form-error" hidden></div>
      <button class="btn btn-primary btn-block" type="submit">${icon('send')}${esc(p ? t('personal.resend') : t('personal.send'))}</button>
    </form></div>`}
  </section>`;
  const form = el.querySelector('form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = form.querySelector('.form-error'); err.hidden = true;
    const fd = Object.fromEntries(new FormData(form));
    if (String(fd.fullName || '').trim().length < 2) { err.textContent = t('personal.errName'); err.hidden = false; return; }
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try { await applyPersonal(fd); toast(t('personal.sent')); render(el); }
    catch (x) { err.textContent = t(coachError(x)); err.hidden = false; btn.disabled = false; }
  });
}

/* ---------- Painel ---------- */
async function dashboard(el) {
  el.innerHTML = `<section class="screen">${head(t('personal.panelTitle'), t('personal.panelText'))}<div class="center-state" style="min-height:160px"><div class="spinner"></div></div></section>`;
  let students = [], templates = [];
  try { [students, templates] = await Promise.all([listStudents(), listTemplates()]); }
  catch (x) { el.querySelector('.center-state').innerHTML = `<p class="muted">${esc(t(coachError(x)))}</p>`; return; }
  const code = getAccess().personal.invite_code;
  const withAlerts = students.map((s) => ({ s, a: alertsFor(s) }));
  const attention = withAlerts.filter(({ a }) => a.some((x) => x.lvl !== 'info')).length;
  const trained7 = students.filter((s) => (s.workouts_7d || 0) > 0).length;

  el.querySelector('.screen').innerHTML = `
    ${head(t('personal.panelTitle'), t('personal.panelText'))}
    <div class="kpis">
      <div class="kpi"><span class="kpi-label">${esc(t('personal.kStudents'))}</span><span class="kpi-value num">${students.length}</span></div>
      <div class="kpi"><span class="kpi-label">${esc(t('personal.kActive'))}</span><span class="kpi-value num">${trained7}</span><span class="kpi-sub">${esc(t('personal.kActiveSub'))}</span></div>
      <div class="kpi"><span class="kpi-label">${esc(t('personal.kAttention'))}</span><span class="kpi-value num">${attention}</span></div>
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">${icon('userPlus')}<h2>${esc(t('personal.inviteTitle'))}</h2></div></div>
      <p class="muted">${esc(t('personal.inviteByIdText'))}</p>
      <form class="form inline-form" data-invite-id novalidate style="margin-top:12px">
        <div class="input-prefix"><span>#</span><input class="input num" name="q" maxlength="7" inputmode="numeric" autocomplete="off" placeholder="${esc(t('friends.addPh'))}"></div>
        <button class="btn btn-primary" type="submit">${icon('send')}${esc(t('personal.inviteBtn'))}</button>
      </form>
      <div class="form-error" hidden></div>
      <div class="my-handle"><div><span class="eyebrow">${esc(t('personal.yourIdOrCode'))}</span><strong class="num">${esc(getProfile()?.public_id ? '#' + getProfile().public_id + ' · ' : '')}${esc(code)}</strong></div>
        <button class="btn btn-sm" data-share>${icon('link')}${esc(t('personal.shareInvite'))}</button></div>
    </div>
    <div class="card">
      <div class="card-head"><span class="eyebrow">${esc(t('personal.students'))} · ${students.length}</span></div>
      ${students.length ? `<ul class="person-list">${withAlerts.map(({ s, a }) => `<li class="person-row student-row">
          <a class="student-link" href="#personal-aluno-${esc(s.student_id)}">
            ${personAvatar(s.student_id, s.name || handle(s))}
            <div class="person-text"><strong>${esc(s.name || handle(s))}${s.name && s.public_id ? ` <span class="muted num">#${esc(s.public_id)}</span>` : ''}</strong>
              <span>${esc(s.plan_meta ? planTitle(s.plan_meta) : t('personal.noPlanShort'))}${s.share_workouts && s.days_per_week ? ' · ' + esc(t('personal.weekCount', { n: s.workouts_7d || 0, d: s.days_per_week })) : ''}</span>
              ${a.length ? `<div class="alert-row">${a.map(alertChip).join('')}</div>` : `<span class="ok-text">${icon('check')}${esc(t('personal.allGood'))}</span>`}
            </div>
            ${icon('chevron')}
          </a></li>`).join('')}</ul>` : `<div class="empty"><p>${esc(t('personal.noStudents'))}</p></div>`}
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">${icon('plan')}<h2>${esc(t('personal.templates'))}</h2></div><span class="chip">${templates.length}</span></div>
      <p class="setting-hint">${esc(t('personal.templatesHint'))}</p>
      ${templates.length ? `<ul class="person-list">${templates.map((tp) => `<li class="person-row" data-tpl="${esc(tp.id)}">
          <div class="person-text"><strong>${esc(tp.name)}</strong><span>${esc(t('results.exercises', { n: (tp.data.days || []).reduce((n, d) => n + (d.exercises || []).length, 0) }))} · ${esc(t('results.perWeek', { d: tp.data.daysPerWeek || (tp.data.days || []).length }))}</span></div>
          <div class="person-actions"><button class="btn btn-sm btn-ghost" data-tpl-rename>${icon('pencil')}</button><button class="btn btn-sm btn-ghost" data-tpl-del>${icon('trash')}</button></div>
        </li>`).join('')}</ul>` : ''}
    </div>`;

  const inv = el.querySelector('[data-invite-id]');
  inv.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = inv.parentElement.querySelector('.form-error'); err.hidden = true;
    const q = cleanTarget(inv.q.value);
    if (!ID_RE.test(q)) { err.textContent = t('friends.errFormat'); err.hidden = false; return; }
    const btn = inv.querySelector('[type="submit"]'); btn.disabled = true;
    try { const r = await inviteStudent(q); toast(t('personal.inviteRes.' + r)); inv.reset(); }
    catch (x) { err.textContent = t(/has_coach/.test(String(x && x.message)) ? 'personal.errStudentHasCoach' : coachError(x)); err.hidden = false; }
    btn.disabled = false;
  });
  el.querySelector('[data-share]').addEventListener('click', async () => {
    const url = personalLink(code);
    const r = await shareOrCopy({ title: 'Apex', text: t('personal.inviteShareText', { url, c: code }), url });
    if (r === 'copied') toast(t('party.copied'));
  });
  el.querySelectorAll('[data-tpl-del]').forEach((b) => b.addEventListener('click', async () => {
    try { await deleteTemplate(b.closest('[data-tpl]').dataset.tpl); toast(t('personal.templateDeleted')); dashboard(el); } catch (x) { toast(t('auth.errGeneric'), 'info'); }
  }));
  el.querySelectorAll('[data-tpl-rename]').forEach((b) => b.addEventListener('click', () => {
    const id = b.closest('[data-tpl]').dataset.tpl;
    const tp = templates.find((x) => x.id === id);
    openSheet({
      title: t('plans.renameTitle'),
      content: `<form class="form" novalidate><input class="input" name="n" maxlength="80" value="${esc(tp.name)}">
        <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
        <button type="submit" class="btn btn-primary">${esc(t('plans.renameSave'))}</button></div></form>`,
      onMount(sheet, close) {
        sheet.querySelector('form').addEventListener('submit', async (e) => {
          e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return;
          try { await renameTemplate(id, n); close(); dashboard(el); } catch (x) { toast(t('auth.errGeneric'), 'info'); }
        });
      }
    });
  }));
}

/* ---------- Página do aluno ---------- */
function progressRows(data) {
  const sets = data.sets || [];
  const now = Date.now();
  const by = new Map();
  for (const s of sets) {
    if (!s.kg || s.k === 'warmup') continue;
    const age = (now - new Date(s.at).getTime()) / DAY;
    const e = by.get(s.e) || { id: s.e, recent: 0, before: 0, sessions: new Set(), recentSessions: new Set() };
    if (age <= 28) { e.recent = Math.max(e.recent, Number(s.kg)); e.recentSessions.add(s.w); }
    else if (age <= 56) e.before = Math.max(e.before, Number(s.kg));
    e.sessions.add(s.w);
    by.set(s.e, e);
  }
  return [...by.values()].filter((e) => e.recent).sort((a, b) => b.sessions.size - a.sessions.size).slice(0, 6);
}

function workoutSheet(studentId, w, data, after) {
  const sets = (data.sets || []).filter((s) => s.w === w.id).sort((a, b) => (a.at > b.at ? 1 : -1));
  const groups = new Map();
  for (const s of sets) { if (!groups.has(s.e)) groups.set(s.e, []); groups.get(s.e).push(s); }
  const day = w.started_at.slice(0, 10);
  openSheet({
    title: `${t('comments.tDay', { k: w.day_key })} · ${dayLabel(w.day_type)}`,
    content: `<p class="muted">${esc(fmtDate(w.started_at, { weekday: 'long', day: '2-digit', month: 'short' }))} · ${esc(formatDuration(w.duration_sec || 0, lang()))}</p>
      <div class="wk-sets">${[...groups.entries()].map(([ex, ss]) => `<div class="wk-ex"><strong>${esc(exerciseName(ex, lang()))}</strong>
        <ul>${ss.map((s) => `<li><span class="num">${s.n}</span><span class="num">${s.kg != null ? esc(String(Number(s.kg))) + ' kg' : '—'} × ${esc(String(s.r ?? '—'))}</span>
          <button class="btn btn-sm btn-ghost" data-cset="set:${esc(w.id)}:${esc(ex)}:${s.n}:${esc(day)}">${icon('message')}${esc(t('comments.onSet'))}</button></li>`).join('')}</ul></div>`).join('') || `<p class="muted">${esc(t('personal.noSets'))}</p>`}</div>`,
    onMount(sheet, close) {
      sheet.querySelectorAll('[data-cset]').forEach((b) => b.addEventListener('click', () => {
        const target = b.dataset.cset;
        close();
        openSheet({
          title: targetLabel(target, null),
          content: `<form class="form" novalidate><textarea class="input textarea" name="body" rows="3" maxlength="1000" placeholder="${esc(t('comments.ph'))}"></textarea>
            <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
            <button type="submit" class="btn btn-primary">${icon('send')}${esc(t('comments.send'))}</button></div></form>`,
          onMount(s2, c2) {
            s2.querySelector('form').addEventListener('submit', async (e) => {
              e.preventDefault(); const body = e.target.body.value.trim(); if (!body) return;
              try { await addComment(studentId, target, body, false); c2(); toast(t('comments.sent')); after(); } catch (x) { toast(t(coachError(x)), 'info'); }
            });
          }
        });
      }));
    }
  });
}

async function studentView(el, id) {
  el.innerHTML = `<section class="screen"><div class="center-state" style="min-height:200px"><div class="spinner"></div></div></section>`;
  let data;
  try { [data] = await Promise.all([studentData(id), loadCatalog()]); }
  catch (x) { el.querySelector('.center-state').innerHTML = `<div class="empty"><p class="muted">${esc(t(coachError(x)))}</p><a class="btn" href="#personal">${esc(t('personal.backPanel'))}</a></div>`; return; }
  const link = data.link;
  const pr = data.profile || {};
  const name = pr.name || handle(pr) || t('friends.someone');
  const planRow = data.plan;
  const plan = planRow && planRow.data;
  const workouts = data.workouts || [];
  const summary = { plan_name: planRow && planTitle(plan), share_workouts: link.share_workouts, last_workout: workouts[0] && workouts[0].started_at,
    days_per_week: plan && plan.daysPerWeek, workouts_28d: workouts.filter((w) => Date.now() - new Date(w.started_at) < 28 * DAY).length,
    plan_started: planRow && planRow.started_at, cycle_weeks: planRow && planRow.cycle_weeks, unread: 0 };
  const alerts = alertsFor(summary);
  const prog = link.share_workouts ? progressRows(data) : [];
  for (const p of prog) if (p.before && p.recent <= p.before && p.recentSessions.size >= 3) alerts.push({ k: 'stalled', p: { e: exerciseName(p.id, lang()) }, lvl: 'warn' });
  const cycleN = planRow ? Math.min(planRow.cycle_weeks, Math.floor((Date.now() - new Date(planRow.started_at)) / (7 * DAY)) + 1) : 0;
  const body = data.body || [];
  const rerender = () => studentView(el, id);

  const [comments, chat] = await Promise.all([
    commentsCard({ studentId: id, plan, coach: true, otherName: name }),
    chatCard({ studentId: id, personalId: null, otherName: name })
  ]);

  el.querySelector('.screen').innerHTML = `
    <a class="btn btn-sm btn-ghost back-link" href="#personal">${esc(t('personal.backPanel'))}</a>
    <header class="student-head">${personAvatar(id, name, 'big')}<div>
      <span class="eyebrow">${esc(t('personal.student'))} · ${esc(t('personal.since', { d: fmtDate(link.created_at) }))}</span>
      <h1>${esc(name)}</h1>${pr.public_id ? `<p class="muted num">#${esc(pr.public_id)}</p>` : ''}</div></header>

    ${alerts.length ? `<div class="card"><div class="card-head"><div class="card-title">${icon('info')}<h2>${esc(t('personal.alerts'))}</h2></div></div>
      <div class="alert-row">${alerts.map(alertChip).join('')}</div></div>` : ''}

    <div class="card">
      <div class="card-head"><div class="card-title">${icon('plan')}<h2>${esc(plan ? planTitle(plan) : t('personal.noPlanShort'))}</h2></div>
        ${plan ? `<span class="chip">${esc(t('plan.week', { n: cycleN, w: planRow.cycle_weeks }))}</span>` : ''}</div>
      ${plan ? weekStrip(plan) : `<p class="muted">${esc(t('personal.noPlanText'))}</p>`}
      <div class="manage-grid" style="margin-top:14px">
        ${plan ? `<button class="btn btn-primary" data-edit>${icon('pencil')}${esc(t('personal.editPlan'))}</button>` : ''}
        <button class="btn" data-new>${icon('plus')}${esc(t('personal.newPlan'))}</button>
        <button class="btn" data-tpl>${icon('copy')}${esc(t('personal.applyTemplate'))}</button>
      </div>
      <p class="setting-hint" style="margin-top:10px">${esc(t('personal.editHint'))}</p>
    </div>

    <div class="card">
      <div class="card-head"><span class="eyebrow">${esc(t('personal.rules'))}</span></div>
      <label class="toggle-row"><span><strong>${esc(t('personal.ruleProg'))}</strong><span class="setting-hint">${esc(t('personal.ruleProgHint'))}</span></span>
        <input type="checkbox" data-rule="prog" ${link.allow_progression ? 'checked' : ''}></label>
      <label class="toggle-row"><span><strong>${esc(t('personal.ruleSwap'))}</strong><span class="setting-hint">${esc(t('personal.ruleSwapHint'))}</span></span>
        <input type="checkbox" data-rule="swap" ${link.allow_swaps ? 'checked' : ''}></label>
      <p class="setting-hint">${esc(t('personal.sharing', { w: t(link.share_workouts ? 'personal.yes' : 'personal.no'), b: t(link.share_body ? 'personal.yes' : 'personal.no') }))}</p>
    </div>

    ${link.share_workouts ? `<div class="card">
      <div class="card-head"><div class="card-title">${icon('calendar')}<h2>${esc(t('personal.recent'))}</h2></div>
        <span class="chip">${esc(t('personal.last28', { n: summary.workouts_28d }))}</span></div>
      ${workouts.length ? `<ul class="person-list">${workouts.slice(0, 10).map((w) => `<li class="person-row"><button class="row-btn" data-wk="${esc(w.id)}">
          <span class="day-badge day-${esc(w.day_key)}">${esc(w.day_key)}</span>
          <div class="person-text"><strong>${esc(dayLabel(w.day_type))}</strong><span>${esc(fmtDate(w.started_at, { weekday: 'short', day: '2-digit', month: 'short' }))} · ${esc(formatDuration(w.duration_sec || 0, lang()))}</span></div>
          ${icon('chevron')}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(t('personal.noWorkouts'))}</p>`}
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">${icon('chart')}<h2>${esc(t('personal.progress'))}</h2></div></div>
      ${prog.length ? `<ul class="person-list">${prog.map((p) => {
        const d = p.before ? Math.round((p.recent - p.before) * 10) / 10 : null;
        return `<li class="person-row"><div class="person-text"><strong>${esc(exerciseName(p.id, lang()))}</strong>
          <span>${esc(t('personal.best28', { kg: p.recent }))}${p.before ? ' · ' + esc(t('personal.before', { kg: p.before })) : ''}</span></div>
          ${d !== null ? `<span class="chip ${d > 0 ? 'chip-accent' : ''}">${d > 0 ? '+' : ''}${d} kg</span>` : ''}</li>`; }).join('')}</ul>`
        : `<p class="muted">${esc(t('personal.noProgress'))}</p>`}
    </div>` : `<div class="card"><p class="muted">${esc(t('personal.workoutsHidden'))}</p></div>`}

    ${link.share_body ? `<div class="card"><div class="card-head"><div class="card-title">${icon('scale')}<h2>${esc(t('personal.body'))}</h2></div></div>
      ${body.length ? `<dl class="admin-dl">${['weight_kg', 'body_fat_pct', 'waist_cm', 'chest_cm', 'arm_cm', 'thigh_cm'].filter((k) => body[0][k] != null).map((k) => {
        const first = [...body].reverse().find((b) => b[k] != null);
        return `<dt>${esc(t('body.' + k))}</dt><dd class="num">${esc(String(body[0][k]))}${first && first !== body[0] ? ` <span class="muted">(${esc(fmtDate(first.measured_on))}: ${esc(String(first[k]))})</span>` : ''}</dd>`; }).join('')}</dl>
        <p class="setting-hint">${esc(t('personal.bodyDate', { d: fmtDate(body[0].measured_on) }))}</p>` : `<p class="muted">${esc(t('personal.noBody'))}</p>`}</div>` : ''}

    ${comments}
    ${chat}

    <button class="btn btn-ghost danger-text" data-remove>${icon('x')}${esc(t('personal.removeStudent'))}</button>`;

  el.querySelector('[data-edit]')?.addEventListener('click', () => {
    enterCoachEdit(id, name, planRow);
    location.hash = '#plano';
  });
  el.querySelector('[data-new]').addEventListener('click', () => {
    enterCoachEdit(id, name, planRow || null);
    getCoachEditTriage(data.triage);
    startBuilder(data.triage || null);
  });
  el.querySelector('[data-tpl]').addEventListener('click', async () => {
    let tpls = [];
    try { tpls = await listTemplates(); } catch (x) { tpls = []; }
    openSheet({
      title: t('personal.applyTemplate'),
      content: tpls.length ? `<p class="muted">${esc(t('personal.applyTemplateText', { n: name }))}</p><div class="more-menu">${tpls.map((tp) => `<button class="nav-item" data-pick="${esc(tp.id)}">${icon('plan')}<span>${esc(tp.name)}</span></button>`).join('')}</div>`
        : `<p class="muted">${esc(t('personal.noTemplates'))}</p>`,
      onMount(sheet, close) {
        sheet.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
          const tp = tpls.find((x) => x.id === b.dataset.pick);
          const { savedOnly, coachId, ...planData } = tp.data;
          try { await setStudentPlan(id, planData); close(); toast(t('personal.planSent')); rerender(); }
          catch (x) { toast(t(coachError(x)), 'info'); }
        }));
      }
    });
  });
  el.querySelectorAll('[data-rule]').forEach((c) => c.addEventListener('change', async () => {
    const prog = el.querySelector('[data-rule="prog"]').checked; const swap = el.querySelector('[data-rule="swap"]').checked;
    try { await studentSettings(id, prog, swap); toast(t('personal.rulesSaved')); } catch (x) { c.checked = !c.checked; toast(t(coachError(x)), 'info'); }
  }));
  el.querySelectorAll('[data-wk]').forEach((b) => b.addEventListener('click', () => {
    const w = workouts.find((x) => x.id === b.dataset.wk);
    workoutSheet(id, w, data, rerender);
  }));
  el.querySelector('[data-remove]').addEventListener('click', () => openSheet({
    title: t('personal.removeTitle', { n: name }),
    content: `<p class="muted">${esc(t('personal.removeText'))}</p><div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
      <button type="button" class="btn btn-danger" data-ok>${esc(t('personal.removeStudent'))}</button></div>`,
    onMount(sheet, close) {
      sheet.querySelector('[data-ok]').addEventListener('click', async () => {
        try { await removeStudent(id); close(); toast(t('personal.removed')); location.hash = '#personal'; } catch (x) { toast(t(coachError(x)), 'info'); }
      });
    }
  }));
  bindComments(el, { studentId: id, after: rerender });
  bindChat(el, { studentId: id, coach: true, after: rerender });
  if (location.hash.includes('mensagens')) el.querySelector('#mensagens')?.scrollIntoView();
}

// A triagem do aluno vira rascunho no construtor (lastTriage no modo personal)
function getCoachEditTriage(answers) { const ce = getCoachEdit(); if (ce) ce.triage = answers || null; }

async function render(el, param) {
  if (demoActive()) {
    el.innerHTML = `<section class="screen">${head(t('personal.title'), '')}<div class="card"><div class="empty"><div class="empty-icon">${icon('whistle')}</div><h3>${esc(t('personal.demo'))}</h3></div></div></section>`;
    return;
  }
  await refreshAccess();
  if (!isPersonal()) return applyView(el);
  if (param && param.startsWith('aluno-')) return studentView(el, param.slice(6));
  return dashboard(el);
}

export default { render };
