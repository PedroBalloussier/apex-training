// Pequenos componentes para pessoas: avatar com iniciais, nome, grupos musculares e datas.
import { t, tl, getLanguage } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { avatarInner } from './avatars.js';
import { supabase } from '../data/supabase.js';

const SWATCH = ['#F472B6', '#818CF8', '#FBBF24', '#38BDF8', '#34D399', '#F87171', '#C084FC'];
export const initials = (n) => String(n || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
export const colorFor = (id) => SWATCH[[...String(id || '')].reduce((s, c) => s + c.charCodeAt(0), 0) % SWATCH.length];

/** Avatar de uma pessoa. Mostra as iniciais e troca pela foto ou pelo avatar desenhado assim que carregar. */
export function personAvatar(id, name, cls = 'sm') {
  const card = cards.get(String(id));
  if (card) return `<span class="avatar member-av ${cls} art" data-av="${esc(id)}" data-av-done="1">${avatarInner(id, card)}</span>`;
  return `<span class="avatar member-av ${cls}" data-av="${esc(id)}" style="background:${colorFor(id)}">${esc(initials(name))}</span>`;
}

/* ---------- Fotos e avatares: carregados em lote e guardados em memória ---------- */
const cards = new Map();
const pending = new Set();
let timer = null, watching = false;

/** Atualiza o cartão de uma pessoa (ex.: depois de trocar a própria foto) e redesenha onde aparece. */
export function setPersonCard(id, card) {
  cards.set(String(id), card);
  document.querySelectorAll(`[data-av="${CSS.escape(String(id))}"]`).forEach(apply);
}

function apply(el) {
  const card = cards.get(el.dataset.av);
  if (!card) return;
  el.innerHTML = avatarInner(el.dataset.av, card);
  el.classList.add('art');
  el.style.background = '';
  el.dataset.avDone = '1';
}

async function flush() {
  timer = null;
  const ids = [...pending].filter((id) => !cards.has(id)).slice(0, 200);
  pending.clear();
  if (!ids.length) return;
  try {
    const { data } = await supabase.rpc('people_cards', { p_ids: ids });
    for (const r of data || []) cards.set(String(r.id), r);
    for (const id of ids) if (!cards.has(id)) cards.set(id, { sex: null, avatar_seed: null, avatar_url: null });
  } catch (e) { return; }
  document.querySelectorAll('[data-av]:not([data-av-done])').forEach(apply);
}

function scan(root) {
  root.querySelectorAll?.('[data-av]:not([data-av-done])').forEach((el) => {
    if (cards.has(el.dataset.av)) apply(el);
    else pending.add(el.dataset.av);
  });
  if (pending.size && !timer) timer = setTimeout(flush, 30);
}

/** Começa a trocar iniciais por avatares em toda a página (chamar uma vez). */
export function watchAvatars() {
  if (watching) return;
  watching = true;
  scan(document);
  new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n.parentElement || n); })
    .observe(document.body, { childList: true, subtree: true });
}
export const handle = (p) => (p && p.public_id ? '#' + p.public_id : '');
export const displayName = (p) => (p && (p.name || handle(p))) || t('friends.someone');
/** Normaliza o que a pessoa digitou: "#403647", "403647" ou um código de link. */
export const cleanTarget = (s) => String(s || '').trim().replace(/^[#@]/, '').toUpperCase();

export function listText(items) {
  if (!items.length) return '';
  try { return new Intl.ListFormat(getLanguage() === 'en' ? 'en' : 'pt-BR', { style: 'long', type: 'conjunction' }).format(items); }
  catch (e) { return items.join(', '); }
}
export const groupsText = (groups) => listText((groups || []).map((g) => t('muscles.' + g)));

/** "Hoje", "Amanhã" ou "qua, 3 dez". */
export function dayText(iso, { long = false } = {}) {
  const d = new Date(iso + 'T12:00:00');
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const diff = Math.round((d - today) / 864e5);
  if (diff === 0) return t('buddy.today');
  if (diff === 1) return t('buddy.tomorrow');
  const wd = (long ? tl('weekdaysLong') : tl('weekdays'))[d.getDay()] || '';
  const dm = new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-US' : 'pt-BR', { day: 'numeric', month: 'short' }).format(d);
  const out = `${wd}, ${dm}`;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return t('notif.now');
  if (s < 3600) return t('notif.min', { n: Math.floor(s / 60) });
  if (s < 86400) return t('notif.hour', { n: Math.floor(s / 3600) });
  return t('notif.day', { n: Math.floor(s / 86400) });
}

export async function shareOrCopy({ title, text, url }) {
  try { if (navigator.share) { await navigator.share({ title, text, url }); return 'shared'; } }
  catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  const txt = url || text;
  try { await navigator.clipboard.writeText(txt); return 'copied'; }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (x) {}
    ta.remove();
    return 'copied';
  }
}
