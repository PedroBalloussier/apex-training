// Conta, perfil, triagens e planos (Supabase).
import { supabase } from './supabase.js';

let session = null;
let profile = null;
let activePlan = null;
const subs = new Set();

const notify = () => subs.forEach((fn) => fn({ session, profile, activePlan }));
export const onAccount = (fn) => { subs.add(fn); return () => subs.delete(fn); };

export const getSession = () => session;
export const getUser = () => session?.user || null;
export const getProfile = () => profile;
export const getActivePlan = () => activePlan;

export function profileComplete(p = profile) {
  return !!(p && p.name && p.birth_date && p.sex && p.height_cm && p.weight_kg);
}

/** Carrega sessão, perfil e plano ativo. Chamar no início do app. */
export async function initAccount() {
  const { data } = await supabase.auth.getSession();
  session = data.session;
  if (session) await loadUserData();
  supabase.auth.onAuthStateChange(async (event, s) => {
    const changedUser = (s?.user?.id || null) !== (session?.user?.id || null);
    session = s;
    if (!s) { profile = null; activePlan = null; notify(); return; }
    if (changedUser) { await loadUserData(); notify(); }
  });
}

async function loadUserData() {
  const uid = session.user.id;
  const [p, plan] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('plans').select('*').eq('status', 'active').maybeSingle()
  ]);
  profile = p.data || { id: uid };
  activePlan = plan.data || null;
}

/* ---------- Autenticação ---------- */
export async function signUp({ name, email, password }) {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { name }, emailRedirectTo: location.origin + location.pathname }
  });
  if (error) throw error;
  return data;
}

export async function signIn({ email, password }) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut();
}

/* ---------- Perfil ---------- */
export async function saveProfile(patch) {
  const uid = getUser().id;
  const { data, error } = await supabase.from('profiles')
    .upsert({ id: uid, ...patch }).select().single();
  if (error) throw error;
  profile = data;
  notify();
  return data;
}

/* ---------- Triagem e planos ---------- */
export async function saveTriage(answers) {
  const { data, error } = await supabase.from('triages').insert({ answers }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function activatePlan(plan, triageId) {
  const { data: id, error } = await supabase.rpc('activate_plan', { p_plan: plan, p_triage: triageId });
  if (error) throw error;
  const { data } = await supabase.from('plans').select('*').eq('id', id).single();
  activePlan = data;
  notify();
  return data;
}

/** Atualiza o conteúdo do plano ativo (trocas de exercício, bi-sets, ordem). */
export async function updateActivePlanData(data) {
  const { data: row, error } = await supabase.from('plans').update({ data }).eq('id', activePlan.id).select().single();
  if (error) throw error;
  activePlan = row;
  return row;
}

/** Todos os planos (ciclos), do mais recente ao mais antigo. */
export async function listPlans() {
  const { data } = await supabase.from('plans').select('*').order('started_at', { ascending: false }).limit(50);
  return data || [];
}

export async function getPlan(id) {
  if (activePlan && activePlan.id === id) return activePlan;
  const { data } = await supabase.from('plans').select('*').eq('id', id).maybeSingle();
  return data;
}

export async function lastTriage() {
  const { data } = await supabase.from('triages').select('answers, created_at')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
}

/** Converte erros do Supabase em chaves de texto do app. */
export function errorKey(err) {
  const msg = (err && (err.message || err.error_description || '')).toLowerCase();
  if (msg.includes('invalid login')) return 'auth.errInvalid';
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'auth.errExists';
  if (msg.includes('password') && (msg.includes('least') || msg.includes('weak') || msg.includes('short'))) return 'auth.errWeak';
  if (msg.includes('email') && msg.includes('invalid')) return 'auth.errEmail';
  if (msg.includes('rate') || msg.includes('too many')) return 'auth.errRate';
  if (msg.includes('fetch') || msg.includes('network')) return 'auth.errNetwork';
  return 'auth.errGeneric';
}

/* ---------- Meus planos: nome, lista guardada, duplicar, apagar ---------- */
const NAME_MAX = 40;

/** Muda o nome de qualquer plano (ativo ou guardado). Nome vazio volta ao nome da divisão. */
export async function renamePlan(row, name) {
  const clean = String(name || '').trim().slice(0, NAME_MAX);
  const data = { ...row.data, customName: clean || undefined };
  if (!clean) delete data.customName;
  const { data: next, error } = await supabase.from('plans').update({ data }).eq('id', row.id).select().single();
  if (error) throw error;
  if (activePlan && activePlan.id === row.id) { activePlan = next; notify(); }
  return next;
}

/** Guarda um plano na lista sem o ativar (fica arquivado e marcado como "guardado"). */
export async function savePlanToList(plan) {
  const data = { ...plan, savedOnly: true };
  const { data: row, error } = await supabase.from('plans').insert({
    name: plan.name || plan.split, split: plan.split, goal: plan.goal,
    cycle_weeks: plan.cycleWeeks || 12, data, status: 'archived', ended_at: null
  }).select().single();
  if (error) throw error;
  return row;
}

/** Cópia de um plano na lista, com " (cópia)" no nome. */
export async function duplicatePlan(row, suffix) {
  const base = row.data.customName || null;
  const copy = { ...row.data, customName: ((base || suffix.title) + ' ' + suffix.tag).slice(0, NAME_MAX) };
  return savePlanToList(copy);
}

/** Usa um plano da lista: começa um ciclo novo com ele. O original guardado sai da lista. */
export async function useListedPlan(row) {
  const { savedOnly, ...plan } = row.data;
  const next = await activatePlan(plan, row.triage_id || null);
  if (savedOnly) await supabase.from('plans').delete().eq('id', row.id);
  return next;
}

/** Apaga um plano que não está ativo. Os treinos registados ficam (sem ligação ao plano). */
export async function deletePlan(row) {
  if (row.status === 'active') throw new Error('active_plan');
  const { error } = await supabase.from('plans').delete().eq('id', row.id);
  if (error) throw error;
}

/** Quantos treinos concluídos cada plano tem. */
export async function workoutCountsByPlan() {
  const { data } = await supabase.from('workouts').select('plan_id, status').eq('status', 'done');
  const out = {};
  (data || []).forEach((w) => { if (w.plan_id) out[w.plan_id] = (out[w.plan_id] || 0) + 1; });
  return out;
}
