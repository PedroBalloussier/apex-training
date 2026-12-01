// Amigos: @usuário, link, pedidos, lista e bloqueios. Também a tela do link (#amigo-CÓDIGO).
import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { getProfile, saveProfile } from '../data/account.js';
import {
  friendsList, friendLookup, friendRequest, friendRespond, friendRemove, friendBlock, friendUnblock,
  friendLink, socialError, USERNAME_RE
} from '../data/social.js';
import { personAvatar, displayName, handle, shareOrCopy } from '../ui/people.js';
import { demoActive } from '../data/demo.js';

const sub = (r) => [handle(r), r.gym].filter(Boolean).join(' · ');

function personRow(r, actions) {
  return `<li class="person-row" data-user="${esc(r.user_id)}">
    ${personAvatar(r.user_id, displayName(r))}
    <div class="person-text"><strong>${esc(displayName(r))}</strong>${sub(r) ? `<span>${esc(sub(r))}</span>` : ''}</div>
    <div class="person-actions">${actions}</div>
  </li>`;
}

export function usernameError(err) {
  const m = String((err && (err.code || '')) + ' ' + ((err && err.message) || '')).toLowerCase();
  if (m.includes('23505') || m.includes('duplicate') || m.includes('username_key')) return 'friends.errTaken';
  if (m.includes('username_format')) return 'friends.errFormat';
  return 'auth.errGeneric';
}

function usernameCard() {
  return `<div class="card">
    <div class="card-head"><div class="card-title">${icon('userPlus')}<h2>${esc(t('friends.pickTitle'))}</h2></div></div>
    <p class="muted">${esc(t('friends.pickText'))}</p>
    <form class="form inline-form" data-username novalidate style="margin-top:12px">
      <div class="input-prefix"><span>@</span><input class="input" name="u" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(t('friends.pickPh'))}"></div>
      <button class="btn btn-primary" type="submit">${esc(t('friends.pickSave'))}</button>
    </form>
    <div class="form-error" hidden></div>
  </div>`;
}

async function renderList(el) {
  const me = getProfile() || {};
  el.innerHTML = `<section class="screen"><header class="screen-head"><span class="eyebrow">${esc(t('friends.eyebrow'))}</span>
    <h1>${esc(t('friends.title'))}</h1><p class="muted">${esc(t('friends.subtitle'))}</p></header>
    <div class="center-state" style="min-height:160px"><div class="spinner"></div></div></section>`;
  let data;
  try { data = await friendsList(); } catch (e) { data = null; }
  if (!data) { el.querySelector('.center-state').innerHTML = `<p class="muted">${esc(t('auth.errGeneric'))}</p>`; return; }
  const { friends, incoming, outgoing, blocked } = data;

  const addCard = `<div class="card">
    <div class="card-head"><div class="card-title">${icon('userPlus')}<h2>${esc(t('friends.addTitle'))}</h2></div></div>
    <form class="form inline-form" data-add novalidate>
      <div class="input-prefix"><span>@</span><input class="input" name="q" maxlength="21" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(t('friends.addPh'))}"></div>
      <button class="btn btn-primary" type="submit">${icon('send')}${esc(t('friends.addBtn'))}</button>
    </form>
    <div class="form-error" hidden></div>
    <div class="my-handle">
      <div><span class="eyebrow">${esc(t('friends.youAre'))}</span><strong>${esc(me.username ? '@' + me.username : '—')}</strong></div>
      <button class="btn btn-sm" data-share ${me.friend_code ? '' : 'disabled'}>${icon('link')}${esc(t('friends.shareLink'))}</button>
    </div>
  </div>`;

  const section = (title, rows, empty) => `<div class="card">
    <div class="card-head"><span class="eyebrow">${esc(title)} · ${rows.length}</span></div>
    ${rows.length ? `<ul class="person-list">${rows.join('')}</ul>` : `<p class="muted">${esc(empty)}</p>`}</div>`;

  const inc = incoming.map((r) => personRow(r, `<button class="btn btn-sm btn-primary" data-accept="${esc(r.friendship_id)}">${esc(t('friends.accept'))}</button>
    <button class="btn btn-sm btn-ghost" data-decline="${esc(r.friendship_id)}">${esc(t('friends.decline'))}</button>`));
  const fr = friends.map((r) => personRow(r, `<button class="icon-btn" data-menu="${esc(r.user_id)}" aria-label="${esc(t('friends.options'))}">${icon('more')}</button>`));
  const out = outgoing.map((r) => personRow(r, `<span class="chip">${esc(t('friends.sent'))}</span><button class="btn btn-sm btn-ghost" data-cancel="${esc(r.user_id)}">${esc(t('sheet.cancel'))}</button>`));
  const bl = blocked.map((r) => personRow(r, `<button class="btn btn-sm btn-ghost" data-unblock="${esc(r.user_id)}">${esc(t('friends.unblock'))}</button>`));

  el.querySelector('.screen').innerHTML = `
    <header class="screen-head"><span class="eyebrow">${esc(t('friends.eyebrow'))}</span>
      <h1>${esc(t('friends.title'))}</h1><p class="muted">${esc(t('friends.subtitle'))}</p></header>
    ${me.username ? '' : usernameCard()}
    ${addCard}
    ${inc.length ? section(t('friends.incoming'), inc, '') : ''}
    ${section(t('friends.list'), fr, t('friends.empty'))}
    ${out.length ? section(t('friends.outgoing'), out, '') : ''}
    ${bl.length ? section(t('friends.blocked'), bl, '') : ''}
    <a class="btn btn-block" href="#gym-buddy">${icon('buddy')}${esc(t('buddy.open'))}</a>`;

  const reload = () => renderList(el);

  const uf = el.querySelector('[data-username]');
  if (uf) uf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = uf.parentElement.querySelector('.form-error'); err.hidden = true;
    const u = String(uf.u.value || '').trim().toLowerCase().replace(/^@/, '');
    if (!USERNAME_RE.test(u)) { err.textContent = t('friends.errFormat'); err.hidden = false; return; }
    try { await saveProfile({ username: u }); toast(t('friends.pickSaved')); reload(); }
    catch (x) { err.textContent = t(usernameError(x)); err.hidden = false; }
  });

  const af = el.querySelector('[data-add]');
  af.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = af.parentElement.querySelector('.form-error'); err.hidden = true;
    const q = String(af.q.value || '').trim().replace(/^@/, '').toLowerCase();
    if (!q) return;
    if (q === me.username) { err.textContent = t('friends.errSelf'); err.hidden = false; return; }
    const btn = af.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      const res = await friendRequest(q);
      toast(t('friends.res.' + res));
      reload();
    } catch (x) { err.textContent = t(socialError(x)); err.hidden = false; btn.disabled = false; }
  });

  const sh = el.querySelector('[data-share]');
  if (sh) sh.addEventListener('click', async () => {
    if (demoActive()) { toast(t('friends.demoLink'), 'info'); return; }
    const url = friendLink(me.friend_code);
    const r = await shareOrCopy({ title: 'Apex', text: t('friends.shareText', { url }), url });
    if (r === 'copied') toast(t('party.copied'));
  });

  const run = async (fn, msg) => { try { await fn(); if (msg) toast(t(msg)); reload(); } catch (x) { toast(t(socialError(x)), 'info'); } };
  el.querySelectorAll('[data-accept]').forEach((b) => b.addEventListener('click', () => run(() => friendRespond(b.dataset.accept, true), 'friends.accepted')));
  el.querySelectorAll('[data-decline]').forEach((b) => b.addEventListener('click', () => run(() => friendRespond(b.dataset.decline, false))));
  el.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => run(() => friendRemove(b.dataset.cancel), 'friends.cancelled')));
  el.querySelectorAll('[data-unblock]').forEach((b) => b.addEventListener('click', () => run(() => friendUnblock(b.dataset.unblock), 'friends.unblocked')));
  el.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', () => {
    const r = friends.find((x) => x.user_id === b.dataset.menu);
    openSheet({
      title: displayName(r),
      content: `<p class="muted">${esc(sub(r))}</p>
        <div class="sheet-list">
          <button class="btn btn-block" data-remove>${icon('x')}${esc(t('friends.remove'))}</button>
          <button class="btn btn-block btn-danger" data-block>${icon('eyeOff')}${esc(t('friends.block'))}</button>
          <p class="setting-hint">${esc(t('friends.blockHint'))}</p>
        </div>`,
      onMount(sheet, close) {
        sheet.querySelector('[data-remove]').addEventListener('click', () => { close(); run(() => friendRemove(r.user_id), 'friends.removed'); });
        sheet.querySelector('[data-block]').addEventListener('click', () => { close(); run(() => friendBlock(r.user_id), 'friends.blockedToast'); });
      }
    });
  }));
}

async function renderLink(el, code) {
  el.innerHTML = `<section class="screen wizard"><div class="center-state" style="min-height:200px"><div class="spinner"></div></div></section>`;
  const me = getProfile() || {};
  let p = null;
  if (String(code).toUpperCase() !== String(me.friend_code || '').toUpperCase()) {
    try { p = await friendLookup(code); } catch (e) { p = null; }
  }
  const box = el.querySelector('.screen');
  if (!p) {
    const own = String(code).toUpperCase() === String(me.friend_code || '').toUpperCase();
    box.innerHTML = `<div class="card"><div class="empty"><div class="empty-icon">${icon('users')}</div>
      <h3>${esc(own ? t('friends.ownLink') : t('friends.linkInvalid'))}</h3>
      <a class="btn" href="#amigos">${esc(t('friends.title'))}</a></div></div>`;
    return;
  }
  box.innerHTML = `<div class="card"><div class="empty">
      ${personAvatar(p.user_id, displayName(p), 'big')}
      <h3>${esc(displayName(p))}</h3>${p.username ? `<p class="muted">@${esc(p.username)}</p>` : ''}
      <p>${esc(t('friends.linkText'))}</p>
      <button class="btn btn-primary" data-send>${icon('userPlus')}${esc(t('friends.linkSend'))}</button>
      <a class="btn btn-ghost" href="#amigos">${esc(t('sheet.cancel'))}</a>
    </div></div>`;
  const send = box.querySelector('[data-send]');
  send.addEventListener('click', async () => {
    send.disabled = true;
    try { const res = await friendRequest(code); toast(t('friends.res.' + res)); location.hash = '#amigos'; }
    catch (x) { toast(t(socialError(x)), 'info'); send.disabled = false; }
  });
}

export default {
  async render(el, param) {
    if (param) return renderLink(el, param);
    return renderList(el);
  }
};
