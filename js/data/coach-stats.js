// Cálculos para o personal: desenvolvimento do aluno e resumo da turma (sem DOM, sem rede).
import { countable } from './techniques.js';
import { perExerciseSessions } from './stats.js';
import { dayOnWeekday, muscleShares } from '../engine/generator.js';

const DAY = 864e5;
export const BODY_KEYS = ['weight_kg', 'body_fat_pct', 'waist_cm', 'chest_cm', 'arm_cm', 'thigh_cm', 'hip_cm'];
const sod = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d) => plus(sod(d), -((sod(d).getDay() + 6) % 7));
const key = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };

/**
 * Adesão entre duas datas (inclusive): treinos feitos ÷ previstos no calendário, sem contar extras da semana.
 * Começa no início do plano. O dia de hoje só conta se já houve treino.
 */
export function adherence(dates, planRow, from, to, now = new Date()) {
  const schedule = planRow && planRow.schedule;
  if (!Array.isArray(schedule) || !schedule.length) return { done: 0, planned: 0 };
  const start = sod(planRow.started_at) > from ? sod(planRow.started_at) : from;
  const days = new Set(dates.map(key));
  const today = key(now);
  const weeks = new Map();
  for (let d = sod(start); d <= to; d = plus(d, 1)) {
    const k = key(d), w = key(monday(d));
    if (!weeks.has(w)) weeks.set(w, { p: 0, d: 0 });
    const x = weeks.get(w);
    if (days.has(k)) x.d++;
    if (schedule.includes(d.getDay()) && (k !== today || days.has(k))) x.p++;
  }
  let done = 0, planned = 0;
  for (const x of weeks.values()) { planned += x.p; done += Math.min(x.d, x.p); }
  return { done, planned };
}
/** Últimas 4 semanas (ou desde o início do plano, se for mais recente). */
export const adherence28 = (dates, planRow, now = new Date()) => adherence(dates, planRow, plus(sod(now), -27), sod(now), now);
/** Baixa adesão só com base suficiente: pelo menos 3 treinos previstos. */
export const isLow = (a) => a.planned >= 3 && a.done / a.planned < 0.6;
/** Queda: nas últimas 2 semanas, 60% ou menos do ritmo das 4 anteriores (que era de 1x por semana ou mais). */
export function dropping(dates, now = new Date()) {
  const n = (a, b) => new Set(dates.filter((x) => { const g = Math.round((sod(now) - sod(x)) / DAY); return g >= a && g <= b; }).map(key)).size;
  const recent = n(0, 13) / 2, before = n(14, 41) / 4;
  return before >= 1 && recent <= before * 0.6 ? { before, recent } : null;
}

/** Desenvolvimento do aluno em N semanas. data: retorno de coach_student_data. */
export function buildDevelopment(data, weeks, getExercise, now = new Date()) {
  const row = data.plan, plan = row && row.data;
  const pr = plan ? { schedule: plan.schedule, started_at: row.started_at } : null;
  const today = sod(now), from = plus(today, -(weeks * 7 - 1));
  const workouts = (data.workouts || []).filter((w) => new Date(w.started_at) >= from);
  const dates = (data.workouts || []).map((w) => w.started_at);
  const eff = pr && sod(pr.started_at) > from ? sod(pr.started_at) : from;

  const adh = adherence(dates, pr, from, today, now);
  // Comparação só quando o plano já valia e há dados de todo o período anterior (o servidor manda 120 dias)
  const pFrom = plus(from, -weeks * 7);
  const prev = pr && weeks * 14 <= 119 && sod(pr.started_at) <= pFrom ? adherence(dates, pr, pFrom, plus(from, -1), now) : null;

  const daySet = new Set(dates.map(key));
  const weekly = [], goal = { met: 0, base: 0 };
  for (let m = +monday(from) === +from ? from : plus(monday(from), 7); m <= today; m = plus(m, 7)) {
    let n = 0;
    for (let i = 0; i < 7; i++) if (daySet.has(key(plus(m, i)))) n++;
    weekly.push({ start: m, value: n });
    if (pr && m >= eff && plus(m, 6) < today) { goal.base++; if (n >= plan.schedule.length) goal.met++; }
  }

  const sets = countable((data.sets || []).filter((s) => new Date(s.at) >= from)
    .map((s) => ({ exercise_id: s.e, workout_id: s.w, reps: s.r, weight_kg: s.kg, technique: s.k, created_at: s.at })));

  // Força: média das 2 primeiras sessões contra a das 2 últimas (1RM estimado; peso corporal usa repetições)
  const strength = [];
  for (const [id, ss] of perExerciseSessions(sets)) {
    if (ss.length < 3) continue;
    const loaded = ss.some((x) => x.e1 > 0), val = (x) => (loaded ? x.e1 : x.reps);
    const use = ss.filter((x) => val(x) > 0);
    if (use.length < 3) continue;
    const k = use.length >= 4 ? 2 : 1, avg = (l) => l.reduce((a, x) => a + val(x), 0) / l.length;
    const a = avg(use.slice(0, k)), b = avg(use.slice(-k)), pct = ((b - a) / a) * 100;
    const span = Math.round((new Date(use[use.length - 1].date) - new Date(use[0].date)) / DAY);
    strength.push({ id, kind: loaded ? 'load' : 'reps', first: a, last: b, pct, sessions: use.length, span,
      status: pct >= 2.5 ? 'up' : pct <= -5 ? 'down' : span >= 21 ? 'flat' : 'steady' });
  }
  const rank = { down: 0, flat: 1, steady: 2, up: 3 };
  strength.sort((a, b) => rank[a.status] - rank[b.status] || b.sessions - a.sessions);

  // Séries por músculo (1 direta, 0,5 indireta): previsto no calendário x feito, desde que o plano vale
  const mus = new Map();
  const add = (id, f, n) => { const e = getExercise(id); if (!e) return; for (const [k, w] of muscleShares(e)) { const m = mus.get(k) || { k, planned: 0, done: 0, direct: false }; m[f] += n * w; if (w === 1) m.direct = true; mus.set(k, m); } };
  if (plan) {
    for (let d = eff; d <= today; d = plus(d, 1)) {
      if (key(d) === key(today) && !daySet.has(key(d))) continue;
      const day = dayOnWeekday(plan, d.getDay());
      if (day) for (const x of day.exercises || []) add(x.id, 'planned', Number(x.sets) || 1);
    }
  }
  sets.filter((s) => new Date(s.created_at) >= eff).forEach((s) => add(s.exercise_id, 'done', 1));
  const muscles = [...mus.values()].sort((a, b) => b.planned - a.planned || b.done - a.done);

  // Pulados: estavam no treino do dia e ficaram sem nenhuma série
  const doneIn = new Map();
  (data.sets || []).forEach((s) => { if (!doneIn.has(s.w)) doneIn.set(s.w, new Set()); doneIn.get(s.w).add(s.e); });
  const skip = new Map();
  for (const w of workouts) {
    if (!Array.isArray(w.ex) || String(w.day_type || '').startsWith('hall:') || !doneIn.has(w.id)) continue;
    for (const id of new Set(w.ex)) { const x = skip.get(id) || { id, total: 0, missed: 0 }; x.total++; if (!doneIn.get(w.id).has(id)) x.missed++; skip.set(id, x); }
  }
  const skipped = [...skip.values()].filter((x) => x.missed >= 2 && x.missed / x.total >= 0.34).sort((a, b) => b.missed - a.missed || b.missed / b.total - a.missed / a.total).slice(0, 6);

  const rows = (data.body || []).filter((b) => new Date(b.measured_on + 'T12:00:00') >= plus(from, -7));
  const body = BODY_KEYS.map((k) => { const l = rows.filter((r) => r[k] != null); if (!l.length) return null;
    const last = l[0], first = l[l.length - 1]; return { k, last: Number(last[k]), first: Number(first[k]), many: l.length > 1, on: last.measured_on }; }).filter(Boolean);

  const dur = workouts.filter((w) => w.duration_sec > 0).map((w) => w.duration_sec);
  return { weeks, from, to: today, eff, adh, prev, goal, weekly, strength, muscles, skipped, body, count: new Set(workouts.map((w) => key(w.started_at))).size,
    avgSec: dur.length ? dur.reduce((a, b) => a + b, 0) / dur.length : null, drop: dropping(dates, now),
    setsDone: muscles.reduce((a, m) => a + m.done, 0), setsPlanned: muscles.reduce((a, m) => a + m.planned, 0) };
}
