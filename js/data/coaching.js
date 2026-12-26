// Personal e alunos: cadastro de personal, vínculo, dados do aluno, comentários, mensagens e modelos.
import { supabase } from './supabase.js';
import { getUser, getCoach, refreshAccess } from './account.js';

async function rpc(name, args = {}) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export function coachError(err) {
  const m = String((err && err.message) || err).toLowerCase();
  if (m.includes('code_not_found')) return 'coach.errCode';
  if (m.includes('user_not_found')) return 'friends.errNotFound';
  if (m.includes('has_coach')) return 'coach.errHasCoach';
  if (m.includes('self')) return 'coach.errSelf';
  if (m.includes('signup_closed')) return 'personal.errClosed';
  if (m.includes('revoked')) return 'personal.errRevoked';
  if (m.includes('demo_unavailable')) return 'personal.demo';
  if (m.includes('no_active_plan')) return 'personal.errNoPlan';
  return 'auth.errGeneric';
}

export const personalLink = (code) => `${location.origin}${location.pathname}#personal-convite-${code}`;

/* ---------- Personal ---------- */
export async function applyPersonal(f) {
  const r = await rpc('personal_apply', { p_full_name: f.fullName, p_registry: f.registry, p_country: f.country,
    p_specialties: f.specialties, p_bio: f.bio, p_proof: f.proof });
  await refreshAccess();
  return r;
}
export const listStudents = async () => (await rpc('personal_students')) || [];
export const classData = () => rpc('personal_dashboard');
export const studentData = (id) => rpc('coach_student_data', { p_student: id });
export const studentSettings = (id, prog, swaps) => rpc('coach_student_settings', { p_student: id, p_progression: prog, p_swaps: swaps });
export const removeStudent = (id) => rpc('coach_remove_student', { p_student: id });
export const setStudentPlan = (id, plan) => rpc('coach_set_plan', { p_student: id, p_plan: plan });
/** Convite para um aluno pelo #ID: sent | pending | already. */
export const inviteStudent = (target) => rpc('coach_invite_student', { p_target: target });

export async function listTemplates() {
  const { data, error } = await supabase.from('coach_templates').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}
export async function deleteTemplate(id) {
  const { error } = await supabase.from('coach_templates').delete().eq('id', id);
  if (error) throw error;
}
export async function renameTemplate(id, name) {
  const { error } = await supabase.from('coach_templates').update({ name }).eq('id', id);
  if (error) throw error;
}

/* ---------- Aluno ---------- */
export async function previewCoach(code) { const r = await rpc('coach_preview', { p_code: code }); return (r && r[0]) || null; }
export async function joinCoach(code, shareWorkouts, shareBody) {
  const r = await rpc('coach_join', { p_code: code, p_share_workouts: shareWorkouts, p_share_body: shareBody });
  await refreshAccess();
  return r;
}
export async function updateSharing(shareWorkouts, shareBody) {
  await rpc('coach_link_update', { p_share_workouts: shareWorkouts, p_share_body: shareBody });
  await refreshAccess();
}
export async function unlinkCoach() { await rpc('coach_unlink'); await refreshAccess(); }

/** Regras que o personal definiu para o aluno (padrão: tudo liberado). */
export function studentRules() {
  const c = getCoach();
  return { progression: !c || c.allow_progression !== false, swaps: !c || c.allow_swaps !== false };
}

/* ---------- Comentários ---------- */
export async function listComments(studentId) {
  const { data, error } = await supabase.from('coach_comments').select('*').eq('student_id', studentId).order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}
export const addComment = (studentId, target, body, pinned = false) =>
  rpc('comment_add', { p_student: studentId, p_target: target, p_body: body, p_pinned: pinned });
export const deleteComment = (id) => rpc('comment_delete', { p_id: id });

/** Notas fixas do personal por exercício ("ex:<dia>:<id>" ou "ex:*:<id>"). */
let pinnedCache = null;
export function resetPinned() { pinnedCache = null; }
export async function loadPinned() {
  const me = getUser(); const c = getCoach();
  if (!me || !c) return new Map();
  if (pinnedCache) return pinnedCache;
  const map = new Map();
  try {
    const { data } = await supabase.from('coach_comments').select('target, body, created_at')
      .eq('student_id', me.id).eq('pinned', true).order('created_at', { ascending: true });
    for (const r of data || []) {
      const m = /^ex:([^:]*):(.+)$/.exec(r.target);
      if (!m) continue;
      const key = m[2];
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ day: m[1], body: r.body });
    }
  } catch (e) { /* sem notas */ }
  pinnedCache = map;
  return map;
}

/* ---------- Mensagens ---------- */
export async function listMessages(studentId, personalId) {
  let q = supabase.from('coach_messages').select('*').eq('student_id', studentId);
  if (personalId) q = q.eq('personal_id', personalId);
  const { data, error } = await q.order('created_at', { ascending: true }).limit(300);
  if (error) throw error;
  return data || [];
}
export const sendMessage = (studentId, body) => rpc('msg_send', { p_student: studentId, p_body: body });
export const markMessagesRead = (studentId) => rpc('msg_read', { p_student: studentId }).catch(() => {});
