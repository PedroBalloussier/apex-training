// Lado do aluno: entrar com o código do personal, o que compartilhar, mensagens e comentários.
import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { getCoach, getUser, getActivePlan, refreshAccess, feature, isPersonal } from '../data/account.js';
import { previewCoach, joinCoach, updateSharing, unlinkCoach, coachError, listMessages } from '../data/coaching.js';
import { personAvatar } from '../ui/people.js';
import { chatCard, bindChat } from '../ui/chat.js';
import { commentsCard, bindComments } from '../ui/comments.js';
import { loadCatalog } from '../data/catalog.js';
import { demoActive } from '../data/demo.js';

const coachName = (c) => (c && (c.full_name || c.name)) || t('coach.yourCoach');

function shareToggles(sw, sb) {
  return `<label class="toggle-row"><span><strong>${esc(t('coach.shareWorkouts'))}</strong><span class="setting-hint">${esc(t('coach.shareWorkoutsHint'))}</span></span>
      <input type="checkbox" name="sw" ${sw ? 'checked' : ''}></label>
    <label class="toggle-row"><span><strong>${esc(t('coach.shareBody'))}</strong><span class="setting-hint">${esc(t('coach.shareBodyHint'))}</span></span>
      <input type="checkbox" name="sb" ${sb ? 'checked' : ''}></label>
    <p class="setting-hint">${esc(t('coach.photosPrivate'))}</p>`;
}

/** Tela de entrada com código (#personal-convite-CÓDIGO ou digitado). */
async function joinView(el, code) {
  el.innerHTML = `<section class="screen wizard"><div class="center-state" style="min-height:200px"><div class="spinner"></div></div></section>`;
  let p = null;
  try { p = await previewCoach(code); } catch (e) { p = null; }
  const box = el.querySelector('.screen');
  const current = getCoach();
  if (!p) {
    box.innerHTML = `<div class="card"><div class="empty"><div class="empty-icon">${icon('whistle')}</div><h3>${esc(t('coach.errCode'))}</h3>
      <a class="btn" href="#meu-personal">${esc(t('nav.coach'))}</a></div></div>`;
    return;
  }
  if (current && current.personal_id !== p.personal_id) {
    box.innerHTML = `<div class="card"><div class="empty"><div class="empty-icon">${icon('whistle')}</div><h3>${esc(t('coach.errHasCoach'))}</h3>
      <p>${esc(t('coach.hasCoachText', { n: coachName(current) }))}</p><a class="btn" href="#meu-personal">${esc(t('nav.coach'))}</a></div></div>`;
    return;
  }
  box.innerHTML = `<div class="card"><div class="empty" style="padding-bottom:8px">
      ${personAvatar(p.personal_id, p.full_name, 'big')}
      <h3>${esc(p.full_name)}</h3>${p.public_id ? `<p class="muted num">#${esc(p.public_id)}</p>` : ''}${p.specialties ? `<p class="muted">${esc(p.specialties)}</p>` : ''}
      ${p.bio ? `<p>${esc(p.bio)}</p>` : ''}
      <p>${esc(t('coach.joinText'))}</p></div>
    <form class="form" novalidate>${shareToggles(true, false)}
      <button class="btn btn-primary btn-block" type="submit">${icon('check')}${esc(t('coach.joinBtn'))}</button>
      <a class="btn btn-ghost btn-block" href="#hoje">${esc(t('sheet.cancel'))}</a></form></div>`;
  const form = box.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try { await joinCoach(code, form.sw.checked, form.sb.checked); toast(t('coach.joined', { n: p.full_name })); location.hash = '#meu-personal'; }
    catch (x) { toast(t(coachError(x)), 'info'); btn.disabled = false; }
  });
}

async function mainView(el, { focusChat = false } = {}) {
  await refreshAccess();
  const c = getCoach();
  const head = `<header class="screen-head"><span class="eyebrow">${esc(t('coach.eyebrow'))}</span><h1>${esc(t('coach.title'))}</h1></header>`;
  if (!c) {
    el.innerHTML = `<section class="screen">${head}
      <div class="card"><div class="card-head"><div class="card-title">${icon('whistle')}<h2>${esc(t('coach.noCoach'))}</h2></div></div>
        <p class="muted">${esc(t('coach.noCoachText'))}</p>
        <form class="form inline-form" data-code novalidate style="margin-top:12px">
          <input class="input code-input" name="code" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="${esc(t('coach.codePh'))}">
          <button class="btn btn-primary" type="submit">${esc(t('coach.continue'))}</button></form></div>
      ${isPersonal() ? '' : `<div class="card"><div class="card-head"><div class="card-title">${icon('shield')}<h2>${esc(t('coach.areYou'))}</h2></div></div>
        <p class="muted">${esc(t('coach.areYouText'))}</p><a class="btn" href="#personal" style="margin-top:12px">${esc(t('coach.applyBtn'))}</a></div>`}
    </section>`;
    const f = el.querySelector('[data-code]');
    f.code.addEventListener('input', () => { f.code.value = f.code.value.toUpperCase().replace(/[^#A-Z0-9]/g, ''); });
    f.addEventListener('submit', (e) => { e.preventDefault(); const v = f.code.value.replace(/^#/, ''); if (v.length >= 6) location.hash = '#personal-convite-' + v; });
    return;
  }
  await loadCatalog();
  const me = getUser().id;
  const plan = getActivePlan();
  const [chat, comments] = await Promise.all([
    chatCard({ studentId: me, personalId: c.personal_id, otherName: coachName(c) }),
    commentsCard({ studentId: me, plan: plan && plan.data, coach: false, otherName: coachName(c) })
  ]);
  el.innerHTML = `<section class="screen">${head}
    <div class="card"><div class="coach-card">${personAvatar(c.personal_id, coachName(c), 'big')}
      <div><h2>${esc(coachName(c))}</h2>${c.public_id ? `<p class="muted num">#${esc(c.public_id)}</p>` : ''}${c.specialties ? `<p class="muted">${esc(c.specialties)}</p>` : ''}
        ${c.active === false ? `<span class="chip chip-danger">${esc(t('coach.inactive'))}</span>` : ''}</div></div>
      <ul class="feature-list" style="margin-top:12px">
        <li>${icon(c.allow_progression ? 'check' : 'x')}<span>${esc(t(c.allow_progression ? 'coach.progOn' : 'coach.progOff'))}</span></li>
        <li>${icon(c.allow_swaps ? 'check' : 'x')}<span>${esc(t(c.allow_swaps ? 'coach.swapOn' : 'coach.swapOff'))}</span></li>
      </ul></div>
    ${chat}
    ${comments}
    <div class="card"><div class="card-head"><span class="eyebrow">${esc(t('coach.sharing'))}</span></div>
      <form class="form" data-share novalidate>${shareToggles(c.share_workouts, c.share_body)}</form></div>
    <button class="btn btn-ghost danger-text" data-unlink>${icon('x')}${esc(t('coach.unlink'))}</button>
  </section>`;
  const rerender = () => mainView(el);
  bindChat(el, { studentId: me, coach: false, after: () => mainView(el, { focusChat: true }) });
  bindComments(el, { studentId: me, after: rerender });
  const sf = el.querySelector('[data-share]');
  sf.addEventListener('change', async () => {
    try { await updateSharing(sf.sw.checked, sf.sb.checked); toast(t('coach.sharingSaved')); } catch (x) { toast(t('auth.errGeneric'), 'info'); }
  });
  el.querySelector('[data-unlink]').addEventListener('click', () => openSheet({
    title: t('coach.unlinkTitle'),
    content: `<p class="muted">${esc(t('coach.unlinkText', { n: coachName(c) }))}</p><div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
      <button type="button" class="btn btn-danger" data-ok>${esc(t('coach.unlink'))}</button></div>`,
    onMount(sheet, close) {
      sheet.querySelector('[data-ok]').addEventListener('click', async () => {
        try { await unlinkCoach(); close(); toast(t('coach.unlinked')); rerender(); } catch (x) { toast(t('auth.errGeneric'), 'info'); }
      });
    }
  }));
  if (focusChat) el.querySelector('#mensagens')?.scrollIntoView({ block: 'start' });
}

/** Card "Mensagem do seu personal" da Welcome. */
export async function coachMessageCard() {
  const c = getCoach();
  if (!c || !feature('personal')) return '';
  let last = null;
  try { const list = await listMessages(getUser().id, c.personal_id); last = list.filter((m) => m.sender_id !== getUser().id).pop() || null; } catch (e) { last = null; }
  return `<a class="card coach-msg ${c.unread ? 'unread' : ''}" href="#mensagens">
    ${personAvatar(c.personal_id, coachName(c), 'sm')}
    <div class="person-text"><span class="eyebrow">${esc(c.unread ? t('coach.newMessage', { n: c.unread }) : t('coach.msgFrom'))}</span>
      <strong>${esc(coachName(c))}</strong>
      <span class="coach-msg-text">${esc(last ? last.body : t('coach.sayHi'))}</span></div>
    <span class="btn btn-sm">${icon('message')}${esc(last ? t('coach.reply') : t('coach.write'))}</span>
  </a>`;
}

export default {
  async render(el, param) {
    if (demoActive()) {
      el.innerHTML = `<section class="screen"><div class="card"><div class="empty"><div class="empty-icon">${icon('whistle')}</div><h3>${esc(t('personal.demo'))}</h3></div></div></section>`;
      return;
    }
    if (param) return joinView(el, param);
    return mainView(el, { focusChat: location.hash === '#mensagens' });
  }
};
