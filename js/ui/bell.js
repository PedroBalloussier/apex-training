// Sino no topo: contador de não lidas e central de notificações com ações rápidas.
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from '../utils/dom.js';
import { openSheet, toast } from './feedback.js';
import { personAvatar, dayText, timeAgo } from './people.js';
import {
  loadNotifications, markAllRead, getUnread, onUnread, refreshUnread,
  friendRespond, buddyRespond, deleteNotification, socialError
} from '../data/social.js';

const badgeText = (n) => (n > 9 ? '9+' : String(n));

export function bellButton() {
  const n = getUnread();
  return `<button class="icon-btn bell-btn" data-act="bell" aria-label="${esc(t('notif.title'))}" title="${esc(t('notif.title'))}">
    ${icon('bell')}<span class="bell-badge num" ${n ? '' : 'hidden'}>${badgeText(n)}</span></button>`;
}

let started = false;
/** Liga o botão e o contador (chamar depois de desenhar a topbar). */
export function bindBell(root) {
  const btn = root.querySelector('[data-act="bell"]');
  if (!btn) return;
  btn.addEventListener('click', openCenter);
  if (started) refreshUnread();
  if (!started) {
    started = true;
    onUnread((n) => {
      document.querySelectorAll('.bell-badge').forEach((b) => { b.hidden = !n; b.textContent = badgeText(n); });
    });
    refreshUnread({ force: true });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshUnread({ force: true }); });
    setInterval(() => { if (document.visibilityState === 'visible') refreshUnread({ force: true }); }, 90000);
  }
}

/** Texto de cada tipo de notificação. Tipos novos entram aqui. */
function describe(n) {
  const d = n.data || {};
  const who = d.actor_name || (d.actor_pid ? '#' + d.actor_pid : t('friends.someone'));
  const day = d.day ? dayText(d.day).toLowerCase() : '';
  const key = 'notif.k.' + n.kind;
  const text = t(key, { n: who, d: day, m: d.text || '', r: d.reason || '' });
  return { who, text: text === key ? t('notif.k.generic') : text };
}

function actionsFor(n) {
  if (n.kind === 'friend_request') {
    return `<div class="notif-actions"><button class="btn btn-sm btn-primary" data-ok="${esc(n.id)}">${esc(t('friends.accept'))}</button>
      <button class="btn btn-sm btn-ghost" data-no="${esc(n.id)}">${esc(t('friends.decline'))}</button></div>`;
  }
  if (n.kind === 'buddy_invite') {
    return `<div class="notif-actions"><button class="btn btn-sm btn-primary" data-ok="${esc(n.id)}">${esc(t('buddy.accept'))}</button>
      <button class="btn btn-sm btn-ghost" data-no="${esc(n.id)}">${esc(t('buddy.decline'))}</button></div>`;
  }
  return '';
}

const LINKS = {
  profile_incomplete: '#perfil',
  friend_request: '#amigos', friend_accepted: '#amigos', buddy_invite: '#gym-buddy', buddy_accepted: '#gym-buddy',
  plan_new: '#plano', plan_updated: '#plano', coach_invite: '#meu-personal', message: '#mensagens', coach_removed: '#meu-personal',
  personal_approved: '#personal', personal_rejected: '#personal', personal_revoked: '#personal'
};

function itemHtml(n) {
  const { who, text } = describe(n);
  const href = (n.data && n.data.href) || LINKS[n.kind] || '';
  return `<li class="notif ${n.read_at ? '' : 'unread'}" data-id="${esc(n.id)}">
    ${n.actor_id ? personAvatar(n.actor_id, who, 'sm') : `<span class="avatar sm notif-sys">${icon('bell')}</span>`}
    <div class="notif-body">
      ${href ? `<a class="notif-text" href="${esc(href)}">${esc(text)}</a>` : `<p class="notif-text">${esc(text)}</p>`}
      <span class="notif-time">${esc(timeAgo(n.created_at))}</span>
      ${actionsFor(n)}
    </div>
  </li>`;
}

export async function openCenter() {
  let list = [];
  try { list = await loadNotifications(); } catch (e) { toast(t('auth.errGeneric'), 'info'); return; }
  const hadUnread = list.some((n) => !n.read_at);
  openSheet({
    title: t('notif.title'),
    content: list.length
      ? `<ul class="notif-list">${list.map(itemHtml).join('')}</ul>`
      : `<div class="empty" style="padding:20px 8px"><div class="empty-icon">${icon('bell')}</div><p>${esc(t('notif.empty'))}</p></div>`,
    onMount(sheet, close) {
      sheet.querySelectorAll('a.notif-text').forEach((a) => a.addEventListener('click', close));
      const act = async (id, ok) => {
        const n = list.find((x) => x.id === id);
        if (!n) return;
        const li = sheet.querySelector(`[data-id="${CSS.escape(id)}"]`);
        li.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        try {
          if (n.kind === 'friend_request') await friendRespond(n.ref, ok);
          else if (n.kind === 'buddy_invite') await buddyRespond(n.ref, ok);
          await deleteNotification(n.id).catch(() => {});
          const box = li.querySelector('.notif-actions');
          if (box) box.outerHTML = `<span class="chip ${ok ? 'chip-accent' : ''}">${esc(ok ? t('notif.done') : t('notif.declined'))}</span>`;
          window.dispatchEvent(new CustomEvent('apex:social'));
        } catch (err) {
          toast(t(socialError(err)), 'info');
          li.querySelectorAll('button').forEach((b) => { b.disabled = false; });
        }
      };
      sheet.querySelectorAll('[data-ok]').forEach((b) => b.addEventListener('click', () => act(b.dataset.ok, true)));
      sheet.querySelectorAll('[data-no]').forEach((b) => b.addEventListener('click', () => act(b.dataset.no, false)));
      if (hadUnread) markAllRead().catch(() => {});
    }
  });
}
