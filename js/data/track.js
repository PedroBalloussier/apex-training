// Dados de uso: registra ações simples (tela aberta, vídeo visto, exercício trocado) em lotes.
// Só funciona depois que a pessoa aceita o aviso (profiles.usage_data = true); o servidor confere de novo.
// Nunca envia textos, medidas, cargas ou limitações.
import { supabase } from './supabase.js';
import { getUser, getProfile, getCoachEdit } from './account.js';
import { demoActive } from './demo.js';

const KEY = 'apex:v1:events';
const MAX_QUEUE = 200, BATCH = 50, WAIT = 15000;
let queue = null, timer = null, sending = false;

export const usageOn = () => !demoActive() && !!getUser() && getProfile()?.usage_data === true;

function load() {
  const uid = getUser()?.id;
  if (queue && queue.uid === uid) return queue;
  try { queue = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { queue = null; }
  if (!queue || queue.uid !== uid || !Array.isArray(queue.items)) queue = { uid, items: [] };
  return queue;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(queue)); } catch (e) { /* sem armazenamento: fica só na memória */ } }

export function track(kind, name) {
  if (!usageOn() || getCoachEdit()) return;
  const q = load();
  q.items.push({ k: kind, ...(name != null ? { n: String(name).toLowerCase() } : {}), t: String(Date.now()) });
  if (q.items.length > MAX_QUEUE) q.items.splice(0, q.items.length - MAX_QUEUE);
  save();
  if (q.items.length >= BATCH) flush();
  else if (!timer) timer = setTimeout(flush, WAIT);
}

export async function flush() {
  clearTimeout(timer); timer = null;
  if (sending || !usageOn()) return;
  const q = load();
  const batch = q.items.slice(0, BATCH);
  if (!batch.length) return;
  sending = true;
  try {
    const { error } = await supabase.rpc('log_events', { p_events: batch });
    if (!error) { q.items = q.items.filter((x) => !batch.includes(x)); save(); }
  } catch (e) { /* sem rede: tenta de novo depois */ }
  sending = false;
}

/** Apaga o que ainda não foi enviado (quando a pessoa desliga). */
export function clearQueue() { queue = null; try { localStorage.removeItem(KEY); } catch (e) { /* nada */ } }

let lastOpen = 0, lastScreen = null;
/** Uma abertura por carregamento e ao voltar depois de 30 min. */
export function trackOpen() {
  if (!usageOn() || Date.now() - lastOpen < 30 * 60000) return;
  lastOpen = Date.now();
  track('open');
}
/** Conta a tela só quando ela muda (redesenhos não contam). */
export function trackScreen(id, param) {
  const key = id + '|' + (param || '');
  if (!usageOn() || key === lastScreen) return;
  lastScreen = key;
  track('screen', id);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush(); else trackOpen();
});
