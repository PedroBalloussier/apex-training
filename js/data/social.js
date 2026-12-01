// Amigos, notificações (sino) e Gym Buddy (Supabase).
import { supabase } from './supabase.js';
import { getUser, getProfile } from './account.js';
import { dayForDate, computeFocus } from '../engine/generator.js';
import { loadCatalog, getExercise } from './catalog.js';

async function rpc(name, args = {}) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const isoDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

/* ---------- Amigos ---------- */
export async function friendsList() {
  const rows = (await rpc('friends_list')) || [];
  const by = (s) => rows.filter((r) => r.status === s).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  return { friends: by('friend'), incoming: by('incoming'), outgoing: by('outgoing'), blocked: by('blocked') };
}
export async function friendLookup(target) { const r = await rpc('friend_lookup', { p_target: target }); return (r && r[0]) || null; }
export const friendRequest = (target) => rpc('friend_request', { p_target: target });
export const friendRespond = (id, accept) => rpc('friend_respond', { p_id: id, p_accept: accept });
export const friendRemove = (userId) => rpc('friend_remove', { p_user: userId });
export const friendBlock = (userId) => rpc('friend_block', { p_user: userId });
export const friendUnblock = (userId) => rpc('friend_unblock', { p_user: userId });
export const friendLink = (code) => `${location.origin}${location.pathname}#amigo-${code}`;

export function socialError(err) {
  const m = String((err && (err.message || err.code)) || err).toLowerCase();
  if (m.includes('user_not_found')) return 'friends.errNotFound';
  if (m.includes('not_friends')) return 'buddy.errNotFriends';
  return 'auth.errGeneric';
}

/* ---------- Notificações ---------- */
let unread = 0;
const subs = new Set();
export const onUnread = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const getUnread = () => unread;
const setUnread = (n) => { if (n !== unread) { unread = n; subs.forEach((fn) => fn(n)); } };

export async function loadNotifications() {
  const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(40);
  if (error) throw error;
  const list = data || [];
  setUnread(list.filter((n) => !n.read_at).length);
  // Avisos que mudam dados já carregados: plano trocado pelo personal, aprovação, vínculo
  const fresh = list.filter((n) => !n.read_at && !seen.has(n.id));
  fresh.forEach((n) => seen.add(n.id));
  if (seenReady && fresh.some((n) => n.kind === 'plan_new' || n.kind === 'plan_updated')) window.dispatchEvent(new CustomEvent('apex:plan-changed'));
  if (seenReady && fresh.some((n) => /^personal_|^student_|^coach_|^admin_/.test(n.kind))) window.dispatchEvent(new CustomEvent('apex:access-changed'));
  seenReady = true;
  return list;
}
const seen = new Set();
let seenReady = false;
let lastRefresh = 0;
export async function refreshUnread({ force = false } = {}) {
  if (!getUser()) return 0;
  if (!force && Date.now() - lastRefresh < 15000) return unread;
  lastRefresh = Date.now();
  try { await loadNotifications(); } catch (e) { /* sem rede: mantém o número */ }
  return unread;
}
export async function markAllRead() {
  await rpc('notif_read', { p_ids: null });
  setUnread(0);
}
export async function deleteNotification(id) {
  await supabase.from('notifications').delete().eq('id', id);
}

/* ---------- Gym Buddy ---------- */
/** Próximos dias de treino do plano: [{ day: 'AAAA-MM-DD', groups: [...] }]. */
export async function buddyRowsFromPlan(plan, days = 14) {
  if (!plan) return [];
  await loadCatalog();
  const out = [];
  const start = new Date(); start.setHours(12, 0, 0, 0);
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i);
    const day = dayForDate(plan, d);
    if (!day || !day.exercises || !day.exercises.length) continue;
    out.push({ day: isoDay(d), groups: computeFocus(day.exercises, getExercise) });
  }
  return out;
}

const SYNC_KEY = 'apex:v1:buddy-sync';
/** Publica o resumo dos próximos dias quando algo mudou (ou apaga, com o toggle desligado). */
export async function syncBuddy(plan, { force = false } = {}) {
  const user = getUser(); const p = getProfile();
  if (!user || !p) return;
  const share = !!p.buddy_share;
  const rows = share ? await buddyRowsFromPlan(plan) : [];
  const from = isoDay(new Date());
  const key = JSON.stringify([user.id, share, from, rows]);
  let last = null;
  try { last = localStorage.getItem(SYNC_KEY); } catch (e) {}
  if (!force && last === key) return;
  await rpc('buddy_sync', { p_from: from, p_rows: rows });
  try { localStorage.setItem(SYNC_KEY, key); } catch (e) {}
}

export async function buddyFeed(from, to) {
  return (await rpc('buddy_feed', { p_from: from, p_to: to })) || [];
}
export const buddyInvite = (userId, day) => rpc('buddy_invite', { p_to: userId, p_day: day });
export const buddyRespond = (id, accept) => rpc('buddy_respond', { p_id: id, p_accept: accept });
export async function gymSuggestions(q) {
  try { return ((await rpc('gym_suggestions', { p_q: q || '' })) || []).map((r) => r.gym); } catch (e) { return []; }
}

/** Ordena: mesma academia primeiro, depois nome. */
export function sortBuddies(rows, myGym) {
  const g = String(myGym || '').trim().toLowerCase();
  return [...rows].sort((a, b) => {
    const sa = g && String(a.gym || '').trim().toLowerCase() === g ? 0 : 1;
    const sb = g && String(b.gym || '').trim().toLowerCase() === g ? 0 : 1;
    return sa - sb || String(a.name || '').localeCompare(String(b.name || ''));
  });
}
