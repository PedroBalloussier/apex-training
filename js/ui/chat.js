// Conversa simples (texto) entre aluno e personal.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from '../utils/dom.js';
import { toast } from './feedback.js';
import { getUser } from '../data/account.js';
import { listMessages, sendMessage, markMessagesRead, coachError } from '../data/coaching.js';
import { refreshUnread } from '../data/social.js';

const fmt = (iso) => new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export async function chatCard({ studentId, personalId, otherName }) {
  let list = [];
  try { list = await listMessages(studentId, personalId); } catch (e) { list = []; }
  const me = getUser()?.id;
  return `<div class="card chat-card" data-chat data-student="${esc(studentId)}" id="mensagens">
    <div class="card-head"><div class="card-title">${icon('message')}<h2>${esc(t('chat.title', { n: otherName }))}</h2></div></div>
    <div class="chat-list">${list.length ? list.map((m) => `<div class="bubble ${m.sender_id === me ? 'mine' : ''}">
        <p>${esc(m.body)}</p><span>${esc(fmt(m.created_at))}</span></div>`).join('') : `<p class="muted">${esc(t('chat.empty'))}</p>`}</div>
    <form class="chat-form" novalidate>
      <textarea class="input textarea" name="body" rows="1" maxlength="2000" placeholder="${esc(t('chat.ph'))}"></textarea>
      <button class="btn btn-primary" type="submit" aria-label="${esc(t('chat.send'))}">${icon('send')}</button>
    </form>
  </div>`;
}

export function bindChat(root, { studentId, coach, after }) {
  const card = root.querySelector('[data-chat]');
  if (!card) return;
  const box = card.querySelector('.chat-list');
  box.scrollTop = box.scrollHeight;
  markMessagesRead(coach ? studentId : null).then(() => refreshUnread({ force: true }));
  const form = card.querySelector('.chat-form');
  form.body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = form.body.value.trim();
    if (!body) return;
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try { await sendMessage(coach ? studentId : null, body); after(); }
    catch (x) { toast(t(coachError(x)), 'info'); btn.disabled = false; }
  });
}
