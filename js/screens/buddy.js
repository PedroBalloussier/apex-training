// Gym Buddy: quem dos amigos vai treinar em cada dia e o que vai treinar. Convite "Bora junto".
import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast } from '../ui/feedback.js';
import { getProfile, saveProfile, getActivePlan } from '../data/account.js';
import {
  buddyFeed, buddyInvite, buddyRespond, syncBuddy, buddyRowsFromPlan, sortBuddies, friendsList,
  isoDay, addDays, socialError
} from '../data/social.js';
import { personAvatar, displayName, groupsText, dayText } from '../ui/people.js';

const sameGym = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Botão ou estado do "Bora junto" para uma linha do feed. */
function inviteControl(r) {
  const k = `data-user="${esc(r.user_id)}" data-day="${esc(r.day)}"`;
  if (r.invite_status === 'accepted') return `<span class="chip chip-accent">${icon('check')}${esc(t('buddy.combined'))}</span>`;
  if (r.invite_status === 'pending' && r.invite_mine) return `<span class="chip">${esc(t('buddy.sent'))}</span>`;
  if (r.invite_status === 'pending') {
    return `<button class="btn btn-sm btn-primary" data-respond="${esc(r.invite_id)}" data-ok="1">${esc(t('buddy.accept'))}</button>
      <button class="btn btn-sm btn-ghost" data-respond="${esc(r.invite_id)}" data-ok="0">${esc(t('buddy.decline'))}</button>`;
  }
  if (r.invite_status === 'declined' && r.invite_mine) return `<span class="chip">${esc(t('buddy.declinedByThem'))}</span>`;
  return `<button class="btn btn-sm" data-invite ${k}>${icon('buddy')}${esc(t('buddy.invite'))}</button>`;
}

function buddyRow(r, myGym) {
  const sg = sameGym(r.gym, myGym);
  return `<li class="person-row">
    ${personAvatar(r.user_id, displayName(r))}
    <div class="person-text"><strong>${esc(displayName(r))}</strong>
      <span>${esc(groupsText(r.groups) || t('buddy.training'))}</span>
      ${r.gym ? `<span class="${sg ? 'same-gym' : ''}">${icon('dumbbell')}${esc(r.gym)}${sg ? ' · ' + esc(t('buddy.sameGym')) : ''}</span>` : ''}
    </div>
    <div class="person-actions">${inviteControl(r)}</div>
  </li>`;
}

/** Liga os botões de convite e resposta; `after` redesenha. */
export function bindBuddyActions(root, after) {
  root.querySelectorAll('[data-invite]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { const res = await buddyInvite(b.dataset.user, b.dataset.day); toast(t(res === 'accepted' ? 'buddy.toastCombined' : 'buddy.toastSent')); after(); }
    catch (x) { toast(t(socialError(x)), 'info'); b.disabled = false; }
  }));
  root.querySelectorAll('[data-respond]').forEach((b) => b.addEventListener('click', async () => {
    root.querySelectorAll(`[data-respond="${CSS.escape(b.dataset.respond)}"]`).forEach((x) => { x.disabled = true; });
    try { await buddyRespond(b.dataset.respond, b.dataset.ok === '1'); if (b.dataset.ok === '1') toast(t('buddy.toastCombined')); after(); }
    catch (x) { toast(t(socialError(x)), 'info'); }
  }));
}

/** Card "Quem vai hoje" da Welcome (vazio quando ninguém vai). */
export async function whoGoesTodayCard() {
  const today = isoDay(new Date());
  let rows = [];
  try { rows = await buddyFeed(today, today); } catch (e) { return ''; }
  if (!rows.length) return '';
  const me = getProfile() || {};
  const list = sortBuddies(rows, me.gym);
  const shown = list.slice(0, 4);
  return `<div class="card buddy-today" data-buddy-today>
    <div class="card-head"><div class="card-title">${icon('buddy')}<h2>${esc(t('buddy.todayTitle'))}</h2></div>
      <a class="btn btn-sm btn-ghost" href="#gym-buddy">${esc(t('buddy.week'))}${icon('chevron')}</a></div>
    <ul class="person-list">${shown.map((r) => buddyRow(r, me.gym)).join('')}</ul>
    ${list.length > shown.length ? `<p class="setting-hint">${esc(t('buddy.more', { n: list.length - shown.length }))}</p>` : ''}
  </div>`;
}

async function render(el) {
  const me = getProfile() || {};
  const plan = getActivePlan();
  const share = !!me.buddy_share;
  const start = new Date(); start.setHours(12, 0, 0, 0);
  const from = isoDay(start), to = isoDay(addDays(start, 6));

  el.innerHTML = `<section class="screen"><header class="screen-head"><span class="eyebrow">${esc(t('buddy.eyebrow'))}</span>
    <h1>${esc(t('buddy.title'))}</h1><p class="muted">${esc(t('buddy.subtitle'))}</p></header>
    <div class="center-state" style="min-height:160px"><div class="spinner"></div></div></section>`;

  let feed = [], mine = [], friendsCount = 0;
  try {
    if (plan) syncBuddy(plan.data).catch(() => {});
    const [f, m, fl] = await Promise.all([buddyFeed(from, to), plan ? buddyRowsFromPlan(plan.data, 7) : [], friendsList()]);
    feed = f; mine = m; friendsCount = fl.friends.length;
  } catch (e) {
    el.querySelector('.center-state').innerHTML = `<p class="muted">${esc(t('auth.errGeneric'))}</p>`;
    return;
  }

  const shareCard = `<div class="card">
    <label class="toggle-row">
      <span><strong>${esc(t('buddy.shareLabel'))}</strong><span class="setting-hint">${esc(t('buddy.shareHint'))}</span></span>
      <input type="checkbox" data-share ${share ? 'checked' : ''}>
    </label>
    <div class="setting-row" style="padding-bottom:0">
      <div class="setting-text"><span class="setting-label">${esc(t('buddy.gym'))}</span>
        <span class="setting-hint">${esc(me.gym || t('buddy.noGym'))}</span></div>
      <a class="btn btn-sm" href="#perfil">${icon('pencil')}${esc(me.gym ? t('buddy.editGym') : t('buddy.setGym'))}</a>
    </div>
  </div>`;

  let body;
  if (!friendsCount) {
    body = `<div class="card"><div class="empty"><div class="empty-icon">${icon('users')}</div>
      <h3>${esc(t('buddy.noFriends'))}</h3><p>${esc(t('buddy.noFriendsText'))}</p>
      <a class="btn btn-primary" href="#amigos">${icon('userPlus')}${esc(t('buddy.addFriends'))}</a></div></div>`;
  } else {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const iso = isoDay(addDays(start, i));
      const rows = sortBuddies(feed.filter((r) => r.day === iso), me.gym);
      const my = mine.find((x) => x.day === iso);
      days.push(`<div class="card buddy-day">
        <div class="card-head"><h2>${esc(dayText(iso, { long: true }))}</h2>
          <span class="chip ${my ? 'chip-accent' : ''}">${esc(my ? t('buddy.youTrain', { g: groupsText(my.groups) }) : t('buddy.youRest'))}</span></div>
        ${rows.length ? `<ul class="person-list">${rows.map((r) => buddyRow(r, me.gym)).join('')}</ul>`
          : `<p class="muted">${esc(t('buddy.nobody'))}</p>`}
      </div>`);
    }
    body = days.join('');
  }

  el.querySelector('.screen').innerHTML = `
    <header class="screen-head"><span class="eyebrow">${esc(t('buddy.eyebrow'))}</span>
      <h1>${esc(t('buddy.title'))}</h1><p class="muted">${esc(t('buddy.subtitle'))}</p></header>
    ${shareCard}
    ${!share && friendsCount ? `<p class="setting-hint">${esc(t('buddy.offHint'))}</p>` : ''}
    ${body}`;

  el.querySelector('[data-share]').addEventListener('change', async (e) => {
    const on = e.target.checked;
    e.target.disabled = true;
    try {
      await saveProfile({ buddy_share: on });
      await syncBuddy(plan ? plan.data : null, { force: true });
      toast(t(on ? 'buddy.shareOn' : 'buddy.shareOff'));
      render(el);
    } catch (x) { e.target.checked = !on; e.target.disabled = false; toast(t('auth.errGeneric'), 'info'); }
  });
  bindBuddyActions(el, () => render(el));
}

export default { render };
