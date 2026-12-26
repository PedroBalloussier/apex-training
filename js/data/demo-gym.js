// Demonstração de academia: tudo aqui é FICTÍCIO e gerado no aparelho. Não lê nem grava no banco.
// Simula alunos, presenças e cancelamentos com uma semente fixa e calcula os mesmos números da aba Métricas.
const DAYS = 210;
const UNITS = [
  { id: 'u1', name: { pt: 'Unidade Centro', en: 'Downtown' }, fee: 149, w: 0.46 },
  { id: 'u2', name: { pt: 'Unidade Praia', en: 'Beachside' }, fee: 129, w: 0.33 },
  { id: 'u3', name: { pt: 'Unidade Norte', en: 'North' }, fee: 119, w: 0.21 }
];
const COACHES = [ // reply = tempo médio de resposta (h); lift = efeito na constância
  { id: 'c1', name: 'Marina T.', unit: 'u1', reply: 2, lift: 0.14 }, { id: 'c2', name: 'Diego A.', unit: 'u1', reply: 9, lift: 0.02 },
  { id: 'c3', name: 'Paula N.', unit: 'u2', reply: 3, lift: 0.11 }, { id: 'c4', name: 'Renato F.', unit: 'u2', reply: 16, lift: -0.05 },
  { id: 'c5', name: 'Sofia M.', unit: 'u3', reply: 5, lift: 0.07 }
];
const FIRST = ['Alice', 'Bruno', 'Camila', 'Daniel', 'Elisa', 'Felipe', 'Gabriela', 'Hugo', 'Isis', 'Jorge', 'Karina', 'Leandro', 'Mônica', 'Nuno', 'Olívia', 'Paulo', 'Raquel', 'Sérgio', 'Tânia', 'Vitor'];
const GOALS = ['hypertrophy', 'fat_loss', 'general', 'strength', 'endurance'];
// Procura por equipamento nos planos (parcela dos treinos) e quantos aparelhos existem por unidade
const EQUIP = [
  { k: 'legpress', share: 0.34, have: 2 }, { k: 'rack', share: 0.31, have: 3 }, { k: 'cable', share: 0.52, have: 5 },
  { k: 'bench', share: 0.38, have: 4 }, { k: 'hip', share: 0.27, have: 1 }, { k: 'treadmill', share: 0.44, have: 12 }
];
// Mapa de calor: aparelho, parcela dos treinos, séries por treino, faixa de maior procura e quanto sobe nela
const HEAT_EQ = [
  ['cable', 0.52, 3.4, 18, 20, 1.15], ['dumbbell', 0.6, 4.2, 17, 20, 1.1], ['bench', 0.38, 3.8, 18, 20, 1.3], ['leg_press', 0.34, 3.6, 17, 19, 1.1], ['rack', 0.31, 4, 6, 8, 1.6],
  ['hip', 0.27, 3.8, 9, 11, 1.9], ['pulldown', 0.42, 3.4, 18, 20, 1.05], ['leg_ext', 0.3, 3.2, 17, 19, 1.1], ['pec_deck', 0.24, 3, 19, 21, 1.3], ['treadmill', 0.44, 1, 6, 9, 1.8]
];

let sim = null;
function simulate() {
  if (sim) return sim;
  let s = 20261;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const pick = (arr, w) => { let x = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const dow = Array.from({ length: DAYS }, (_, ago) => { const d = new Date(today); d.setDate(d.getDate() - ago); return (d.getDay() + 6) % 7; });
  const dayW = [1.18, 1.12, 1.08, 1.0, 0.84, 0.5, 0.2];
  const members = [];
  for (let i = 0; i < 1480; i++) {
    const unit = pick(UNITS, UNITS.map((u) => u.w));
    const joined = rnd() < 0.55 ? DAYS + Math.floor(rnd() * 500) : Math.floor(rnd() * DAYS); // dias atrás
    const recent = joined < 100;
    const goal = pick(GOALS, recent ? [30, 24, 27, 13, 6] : [41, 27, 16, 11, 5]);
    const dpw = pick([2, 3, 4, 5], [18, 42, 26, 14]);
    const list = COACHES.filter((c) => c.unit === unit.id);
    const coach = rnd() < 0.38 ? list[Math.floor(rnd() * list.length)] : null;
    const base = Math.min(0.99, Math.max(0.12, 0.52 + rnd() * 0.5 + (coach ? coach.lift : -0.05)));
    // Parte dos alunos perde o ritmo num certo dia e, semanas depois, cancela
    const drops = rnd() < (recent ? 0.34 : 0.36) - (coach ? coach.lift : 0);
    const dropAgo = drops ? Math.floor(rnd() * Math.min(joined, DAYS)) : -1;
    const cancelAgo = drops && rnd() < 0.62 ? dropAgo - 24 - Math.floor(rnd() * 40) : -1;
    const visits = [];
    for (let ago = Math.min(joined, DAYS - 1); ago >= 0; ago--) {
      if (cancelAgo >= 0 && ago <= cancelAgo) break;
      const fade = ago <= dropAgo ? Math.max(0, 0.45 - (dropAgo - ago) * 0.02) : 1;
      if (rnd() < (dpw / 7) * dayW[dow[ago]] * base * fade * 1.12) visits.push(ago);
    }
    members.push({ id: i, name: FIRST[i % FIRST.length] + ' ' + String.fromCharCode(65 + Math.floor(rnd() * 22)) + '.', unit, joined, goal, dpw, coach, visits, cancelAgo });
  }
  sim = { today, dow, members };
  return sim;
}
const inRange = (m, a, b) => m.visits.reduce((n, v) => n + (v >= a && v <= b ? 1 : 0), 0); // dias atrás, de a até b
const active = (m, ago = 0) => m.joined >= ago && !(m.cancelAgo >= 0 && m.cancelAgo >= ago);

/** Risco de cancelamento por regra simples e explicável. Devolve null se não há sinal. */
export function risk(m) {
  if (!active(m) || m.joined < 14) return null;
  const last = m.visits.length ? m.visits[m.visits.length - 1] : m.joined;
  const now2 = inRange(m, 0, 13) / 2, before = inRange(m, 14, 69) / Math.min(8, Math.max(1, (m.joined - 13) / 7));
  if (last > 45) return null; // já parou há muito tempo: é reconquista, não risco
  if (m.joined <= 60 && inRange(m, 0, 29) < 4) return { why: 'newbie', last, before, score: 48 + (60 - m.joined) / 10 };
  // Primeiro quem treinava bastante e parou há pouco: é quem tem mais chance de voltar
  if (last >= 14) return { why: 'absent', last, before, score: before * 22 - (last - 14) };
  if (before >= 1.5 && now2 <= before * 0.4) return { why: 'drop', last, before, now: now2, score: before * 18 };
  return null;
}

export function gymDemoData({ days = 84, unit = 'all' } = {}) {
  const { today, dow, members } = simulate();
  // unit: 'all', um id ou uma lista de ids
  const has = (id) => unit === 'all' || (Array.isArray(unit) ? unit.includes(id) : unit === id);
  const all = members.filter((m) => has(m.unit.id));
  const now = all.filter((m) => active(m));
  const iso = (ago) => { const d = new Date(today); d.setDate(d.getDate() - ago); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  // Semanas completas (segunda a domingo): lastSun = dias até o último domingo fechado
  const lastSun = dow[0] + 1;
  const weekly = [];
  for (let e = lastSun; e + 6 < days; e += 7) {
    const st = all.filter((m) => active(m, e + 6));
    weekly.unshift({ w: iso(e + 6), presences: all.reduce((n, m) => n + inRange(m, e, e + 6), 0), base: st.length, met: st.filter((m) => inRange(m, e, e + 6) >= m.dpw).length,
      planned: st.reduce((n, m) => n + m.dpw, 0), done: st.reduce((n, m) => n + Math.min(m.dpw, inRange(m, e, e + 6)), 0) });
  }
  const sum = (k) => weekly.reduce((n, w) => n + w[k], 0);
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  all.forEach((m) => m.visits.forEach((v) => { if (v < days) weekdays[dow[v]]++; }));
  const shape = [0, 0, 0, 0, 0, 0, 5, 9, 8, 5, 4, 4, 6, 5, 3, 3, 5, 10, 15, 14, 9, 4, 1, 0];
  // Fim de semana: movimento de manhã. Terça e quinta: noite mais cheia. Sexta: menos gente à noite.
  const weekend = [0, 0, 0, 0, 0, 0, 0, 3, 9, 14, 15, 11, 6, 3, 2, 3, 4, 4, 2, 1, 0, 0, 0, 0];
  const total = weekdays.reduce((a, b) => a + b, 0), shapeSum = shape.reduce((a, b) => a + b, 0);
  const work = [];
  weekdays.forEach((n, d) => {
    const sh = d > 4 ? weekend : shape.map((x, h) => (h >= 18 && h <= 20 ? x * (d === 1 || d === 3 ? 1.22 : d === 4 ? 0.68 : 1) : x));
    const s = sh.reduce((a, b) => a + b, 0);
    sh.forEach((x, h) => { const v = Math.round((x / s) * n); if (v) work.push([d, h, v]); });
  });
  const hours = shape.map((_, h) => work.reduce((a, c) => a + (c[1] === h ? c[2] : 0), 0));
  // Séries por aparelho: parcela dos treinos x séries, com o horário em que cada um é mais procurado
  const stations = Object.fromEntries(HEAT_EQ.map(([k, share, sets, from, to, up]) => [k, work.map(([d, h, n]) => [d, h, Math.round(n * share * sets * (h >= from && h <= to ? up : 1))]).filter((c) => c[2])]));
  // Os 60 primeiros dias: só quem já teve tempo de completá-los
  const mature = all.filter((m) => m.joined >= 60 && m.joined < 60 + days);
  const early = (m, n) => m.visits.filter((v) => v > m.joined - n).length;
  const goalsOf = (list) => GOALS.map((k) => ({ k, n: list.filter((m) => m.goal === k).length })).sort((a, b) => b.n - a.n);
  const risks = now.map((m) => ({ m, r: risk(m) })).filter((x) => x.r).sort((a, b) => b.r.score - a.r.score || a.m.id - b.m.id);
  const cancels = all.filter((m) => m.cancelAgo >= 0 && m.cancelAgo < days).length;
  const activeStart = all.filter((m) => active(m, days)).length;
  const kept = (m, n) => m.joined - n >= 0 && active(m, m.joined - n);
  // Cada etapa conta só quem passou pela anterior
  const steps = [mature]; [(m) => early(m, 7) >= 1, (m) => early(m, 30) >= 5, (m) => kept(m, 60) && m.visits.some((v) => v <= m.joined - 45 && v >= m.joined - 60)]
    .forEach((fn) => steps.push(steps[steps.length - 1].filter(fn)));
  const peakPerDay = (total / days) * (15 / shapeSum) * 1.15; // presenças na hora de pico
  const units = UNITS.filter((u) => has(u.id)).length;
  return {
    days, weekly, weekdays, hours, heat: { n: work.reduce((a, c) => a + c[2], 0), from: iso(days - 1), to: iso(0), work, stations },
    kpi: { accounts: now.length, trained: now.filter((m) => inRange(m, 0, days - 1) > 0).length, goal_met: sum('met'), goal_base: sum('base'), adh_done: sum('done'), adh_base: sum('planned'),
      presences: total, signups: all.filter((m) => m.joined < days).length, cancels, activeStart, risk: risks.length, riskFee: risks.reduce((n, x) => n + x.m.unit.fee, 0) },
   funnel: steps.map((l) => l.length),
    retention: [1, 4, 8, 12].map((w) => { const b = all.filter((m) => m.joined < DAYS && m.joined > w * 7 + 6); return { w, base: b.length, n: b.filter((m) => inRange(m, m.joined - w * 7 - 6, m.joined - w * 7) > 0).length }; }),
    goals: goalsOf(now), goalsNew: goalsOf(all.filter((m) => m.joined < 90)), goalsOld: goalsOf(all.filter((m) => m.joined >= 90)),
    risks: risks.slice(0, 8).map(({ m, r }) => ({ name: m.name, unit: m.unit.name, coach: m.coach ? m.coach.name : null, why: r.why, last: r.last, before: r.before, now: r.now, fee: m.unit.fee })),
    coaches: COACHES.filter((c) => has(c.unit)).map((c) => {
      const st = members.filter((m) => m.coach === c), nowSt = st.filter((m) => active(m)), start = st.filter((m) => active(m, days));
      let done = 0, plan = 0;
      for (let e = lastSun; e + 6 < days; e += 7) st.filter((m) => active(m, e + 6)).forEach((m) => { plan += m.dpw; done += Math.min(m.dpw, inRange(m, e, e + 6)); });
      return { name: c.name, students: nowSt.length, done, plan, kept: start.filter((m) => active(m)).length, start: start.length, reply: c.reply, risk: nowSt.filter((m) => risk(m)).length };
    }),
    // pessoas por aparelho na hora de pico
    equip: EQUIP.map((q) => ({ k: q.k, people: Math.max(1, Math.round((peakPerDay / units) * q.share)), have: q.have })).sort((a, b) => b.people / b.have - a.people / a.have),
    units: UNITS.filter((u) => has(u.id)).map((u) => { const l = members.filter((m) => m.unit === u); const n = l.filter((m) => active(m)); let base = 0, met = 0;
      for (let e = lastSun; e + 6 < days; e += 7) l.filter((m) => active(m, e + 6)).forEach((m) => { base++; if (inRange(m, e, e + 6) >= m.dpw) met++; });
      return { id: u.id, name: u.name, accounts: n.length, presences: l.reduce((a, m) => a + inRange(m, 0, days - 1), 0), met, base, risk: n.filter((m) => risk(m)).length,
        cancels: l.filter((m) => m.cancelAgo >= 0 && m.cancelAgo < days).length, start: l.filter((m) => active(m, days)).length }; })
  };
}
export const DEMO_UNITS = UNITS;
