// Comentários entre aluno e personal: no plano, no dia, no exercício e na série.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from '../utils/dom.js';
import { toast } from './feedback.js';
import { getUser } from '../data/account.js';
import { exerciseName } from '../data/catalog.js';
import { dayTitle } from '../data/labels.js';
import { listComments, addComment, deleteComment, coachError, resetPinned } from '../data/coaching.js';
import { timeAgo } from './people.js';

const fmtDay = (iso) => new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short' }).format(new Date(iso));

export function targetLabel(target, plan) {
  const lang = getLanguage();
  const p = String(target).split(':');
  const day = (k) => (plan && plan.days || []).find((d) => d.key === k);
  if (p[0] === 'plan') return t('comments.tPlan');
  if (p[0] === 'day') { const d = day(p[1]); return `${t('comments.tDay', { k: p[1] })}${d ? ' · ' + dayTitle(d) : ''}`; }
  if (p[0] === 'ex') return `${p[1] && p[1] !== '*' ? p[1] + ' · ' : ''}${exerciseName(p[2], lang)}`;
  if (p[0] === 'set') return t('comments.tSet', { d: p[4] ? fmtDay(p[4]) : '', e: exerciseName(p[2], lang), n: p[3] });
  return target;
}

function targetOptions(plan) {
  const lang = getLanguage();
  const days = (plan && plan.days) || [];
  return `<option value="plan">${esc(t('comments.tPlan'))}</option>
    ${days.map((d) => `<optgroup label="${esc(t('comments.tDay', { k: d.key }))} · ${esc(dayTitle(d))}">
      <option value="day:${esc(d.key)}">${esc(t('comments.wholeDay', { k: d.key }))}</option>
      ${(d.exercises || []).map((x) => `<option value="ex:${esc(d.key)}:${esc(x.id)}">${esc(exerciseName(x.id, lang))}</option>`).join('')}
    </optgroup>`).join('')}`;
}

/**
 * Card de comentários. `coach` = quem está vendo é o personal. `names` = { me, other }.
 * Retorna HTML; depois chame bindComments(root, opts).
 */
export async function commentsCard({ studentId, plan, coach, otherName }) {
  let list = [];
  try { list = await listComments(studentId); } catch (e) { list = []; }
  const me = getUser()?.id;
  const groups = new Map();
  for (const c of list) { if (!groups.has(c.target)) groups.set(c.target, []); groups.get(c.target).push(c); }
  const ordered = [...groups.entries()].sort((a, b) => (b[1][b[1].length - 1].created_at > a[1][a[1].length - 1].created_at ? 1 : -1));
  const item = (c) => `<li class="comment ${c.author_id === me ? 'mine' : ''}">
      <div class="comment-meta"><strong>${esc(c.author_id === me ? t('comments.you') : otherName)}</strong>
        <span>${esc(timeAgo(c.created_at))}</span>${c.pinned ? `<span class="chip chip-accent">${esc(t('comments.pinned'))}</span>` : ''}
        ${c.author_id === me ? `<button class="icon-btn sm" data-del-comment="${esc(c.id)}" aria-label="${esc(t('plans.delete'))}">${icon('trash')}</button>` : ''}</div>
      <p>${esc(c.body)}</p></li>`;
  return `<div class="card comments-card" data-comments data-student="${esc(studentId)}">
    <div class="card-head"><div class="card-title">${icon('message')}<h2>${esc(t('comments.title'))}</h2></div><span class="chip">${list.length}</span></div>
    ${ordered.length ? ordered.map(([target, cs]) => `<div class="comment-group">
        <span class="eyebrow">${esc(targetLabel(target, plan))}</span>
        <ul class="comment-list">${cs.map(item).join('')}</ul>
        <button class="btn btn-sm btn-ghost" data-reply="${esc(target)}">${esc(t('comments.reply'))}</button>
      </div>`).join('') : `<p class="muted">${esc(coach ? t('comments.emptyCoach') : t('comments.emptyStudent'))}</p>`}
    <form class="form comment-form" novalidate>
      <div class="field"><label>${esc(t('comments.about'))}</label>
        <select class="input" name="target">${targetOptions(plan)}</select></div>
      <textarea class="input textarea" name="body" rows="2" maxlength="1000" placeholder="${esc(t('comments.ph'))}"></textarea>
      ${coach ? `<label class="toggle-row" data-pin-row hidden><span><strong>${esc(t('comments.pinLabel'))}</strong><span class="setting-hint">${esc(t('comments.pinHint'))}</span></span><input type="checkbox" name="pinned"></label>` : ''}
      <button class="btn btn-primary" type="submit">${icon('send')}${esc(t('comments.send'))}</button>
    </form>
  </div>`;
}

export function bindComments(root, { studentId, after }) {
  const card = root.querySelector(`[data-comments][data-student="${CSS.escape(studentId)}"]`);
  if (!card) return;
  const form = card.querySelector('.comment-form');
  const sel = form.target;
  const pinRow = form.querySelector('[data-pin-row]');
  const syncPin = () => { if (pinRow) pinRow.hidden = !sel.value.startsWith('ex:'); };
  sel.addEventListener('change', syncPin); syncPin();
  card.querySelectorAll('[data-reply]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.reply;
    if (![...sel.options].some((o) => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = b.closest('.comment-group').querySelector('.eyebrow').textContent; sel.appendChild(o); }
    sel.value = v; syncPin(); form.body.focus();
  }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = form.body.value.trim();
    if (!body) return;
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try { await addComment(studentId, sel.value, body, !!(form.pinned && form.pinned.checked)); resetPinned(); toast(t('comments.sent')); after(); }
    catch (x) { toast(t(coachError(x)), 'info'); btn.disabled = false; }
  });
  card.querySelectorAll('[data-del-comment]').forEach((b) => b.addEventListener('click', async () => {
    try { await deleteComment(b.dataset.delComment); resetPinned(); after(); } catch (x) { toast(t('auth.errGeneric'), 'info'); }
  }));
}

/** Formulário curto para comentar uma série específica (usado pelo personal). */
export async function commentOnSet({ studentId, target, body }) {
  await addComment(studentId, target, body, false);
}
