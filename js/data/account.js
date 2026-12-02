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
/* ---------- Acesso: papel, bloqueio, personal e recursos ligados ---------- */
let access = { role: null, blocked: false, personal: null, features: {} };
let coach = null; // vínculo do aluno com o personal (ou null)
export const getAccess = () => access;
export const getCoach = () => coach;
/** Recurso ligado pelo admin (padrão: ligado). */
export const feature = (k) => access.features[k] !== false;
export const isPersonal = () => !!(access.personal && access.personal.status === 'approved') && feature('personal');
export async function refreshAccess() {
  if (!session) return access;
  try {
    const [a, c] = await Promise.all([supabase.rpc('my_access'), supabase.rpc('my_coach')]);
    if (!a.error && a.data) access = { role: null, blocked: false, personal: null, features: {}, ...a.data, features: a.data.features || {} };
    if (!c.error) coach = c.data || null;
  } catch (e) { /* sem rede: mantém o último */ }
  return access;
}

/* ---------- Modo "editar plano do aluno" (personal) ----------
   Enquanto ativo, o editor de plano trabalha no plano do aluno e salva pelo servidor. */
let coachEdit = null; // { studentId, name, row }
export const getCoachEdit = () => coachEdit;
export function enterCoachEdit(studentId, name, row) { coachEdit = { studentId, name, row }; notify(); }
export function exitCoachEdit() { if (coachEdit) { coachEdit = null; notify(); } }

export const getActivePlan = () => (coachEdit ? coachEdit.row : activePlan);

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
  await refreshAccess();
}

/** Recarrega o plano ativo (ex.: o personal mudou o plano). */
export async function reloadActivePlan() {
  if (!session) return null;
  const { data } = await supabase.from('plans').select('*').eq('status', 'active').maybeSingle();
  activePlan = data || null;
  notify();
  return activePlan;
}

/* ---------- Autenticação ---------- */
export async function signUp({ first, last, email, password }) {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { name: `${first} ${last}`.trim(), first_name: first, last_name: last }, emailRedirectTo: location.origin + location.pathname }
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
  if (coachEdit) {
    const { data: id, error } = await supabase.rpc('coach_set_plan', { p_student: coachEdit.studentId, p_plan: plan });
    if (error) throw error;
    coachEdit.row = { id, user_id: coachEdit.studentId, name: plan.name, split: plan.split, goal: plan.goal,
      cycle_weeks: plan.cycleWeeks || 12, data: plan, status: 'active', started_at: new Date().toISOString() };
    notify();
    return coachEdit.row;
  }
  const { data: id, error } = await supabase.rpc('activate_plan', { p_plan: plan, p_triage: triageId });
  if (error) throw error;
  const { data } = await supabase.from('plans').select('*').eq('id', id).single();
  activePlan = data;
  notify();
  return data;
}

/** Atualiza o conteúdo do plano ativo (trocas de exercício, bi-sets, ordem). */
export async function updateActivePlanData(data) {
  if (coachEdit) {
    const { error } = await supabase.rpc('coach_update_plan', { p_student: coachEdit.studentId, p_plan: data });
    if (error) throw error;
    coachEdit.row = { ...coachEdit.row, data };
    return coachEdit.row;
  }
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
  if (coachEdit) return coachEdit.triage ? { answers: coachEdit.triage } : null;
  const { data } = await supabase.from('triages').select('answers, created_at')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
}

/** Converte erros do Supabase em chaves de texto do app. */
export function errorKey(err) {
  const msg = (err && (err.message || err.error_description || '')).toLowerCase();
  if (msg.includes('wrong_current')) return 'password.errCurrent';
  if (msg.includes('should be different') || msg.includes('same password')) return 'password.errSame';
  if (msg.includes('invalid login')) return 'auth.errInvalid';
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'auth.errExists';
  if (msg.includes('password') && (msg.includes('least') || msg.includes('weak') || msg.includes('short'))) return 'auth.errWeak';
  if (msg.includes('email') && msg.includes('invalid')) return 'auth.errEmail';
  if (msg.includes('rate') || msg.includes('too many')) return 'auth.errRate';
  if (msg.includes('fetch') || msg.includes('network')) return 'auth.errNetwork';
  return 'auth.errGeneric';
}

/** Troca de senha: confirma a senha atual e grava a nova. */
export async function changePassword(current, next) {
  if (!session) throw new Error('not_authenticated');
  const { error: e1 } = await supabase.auth.signInWithPassword({ email: session.user.email, password: current });
  if (e1) throw Object.assign(new Error('wrong_current'), { code: 'wrong_current' });
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) throw error;
}

/* ---------- Meus planos: nome, lista guardada, duplicar, apagar ---------- */
const NAME_MAX = 40;

/** Muda o nome de qualquer plano (ativo ou guardado). Nome vazio volta ao nome da divisão. */
export async function renamePlan(row, name) {
  const clean = String(name || '').trim().slice(0, NAME_MAX);
  const data = { ...row.data, customName: clean || undefined };
  if (!clean) delete data.customName;
  if (coachEdit && row === coachEdit.row) return updateActivePlanData(data);
  const { data: next, error } = await supabase.from('plans').update({ data }).eq('id', row.id).select().single();
  if (error) throw error;
  if (activePlan && activePlan.id === row.id) { activePlan = next; notify(); }
  return next;
}

/** Guarda um plano na lista sem o ativar (fica arquivado e marcado como "guardado"). */
export async function savePlanToList(plan) {
  if (coachEdit) {
    // No modo personal, "guardar sem ativar" vira um modelo do personal
    const { data: row, error } = await supabase.from('coach_templates')
      .insert({ name: (plan.customName || plan.name || plan.split || 'Modelo').slice(0, 80), data: plan }).select().single();
    if (error) throw error;
    return row;
  }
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
