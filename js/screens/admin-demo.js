// Demonstração de academia (modo apresentação): só o admin abre, os dados são fictícios e nada vem do banco.
// Travar (opcional) encerra o acesso do admin: ao sair, pede a senha.
import { t, tl, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast } from '../ui/feedback.js';
import { gymDemoData, DEMO_UNITS } from '../data/demo-gym.js';
import { num, pct, kpiCard, kpiRatio, block, bars, table, goalName,
  funnelBlock, retentionBlock, weeklyBlock, goalWeekBlock, weekdaysBlock, hoursBlock } from '../ui/metrics-view.js';

const money = (v) => new Intl.NumberFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);

export function renderGymDemo(app, { onExit, onLock }) {
  let locked = false;
  const st = { days: 84, unit: 'all', mode: 'pct' };
  const lang = () => (getLanguage() === 'en' ? 'en' : 'pt');
  const seg = (name, opts, value) => `<div class="seg" role="group" data-d="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value)}">${esc(l)}</button>`).join('')}</div>`;

  function insights(d) {
    const best = [...d.coaches].sort((a, b) => b.done / b.plan - a.done / a.plan);
    const top = best[0], low = best[best.length - 1], eq = d.equip[0];
    const share = (list, k) => { const tot = list.reduce((a, g) => a + g.n, 0); return tot ? (list.find((g) => g.k === k)?.n || 0) / tot : 0; };
    const up = [...d.goalsNew].map((g) => ({ k: g.k, diff: share(d.goalsNew, g.k) - share(d.goalsOld, g.k) })).sort((a, b) => b.diff - a.diff)[0];
    const items = [
      [t('gdemo.i1', { n: num(d.kpi.risk) }), t('gdemo.i1t', { v: money(d.kpi.riskFee) })],
      [t('gdemo.i2', { e: t('gdemo.eq.' + eq.k) }), t('gdemo.i2t', { p: eq.people, h: eq.have })],
      best.length > 1 ? [t('gdemo.i3', { n: top.name }), t('gdemo.i3t', { a: pct(top.done, top.plan), b: pct(low.done, low.plan), l: low.name })]
        : [t('gdemo.i4', { g: goalName(up.k) }), t('gdemo.i4t', { a: Math.round(share(d.goalsNew, up.k) * 100) + '%', b: Math.round(share(d.goalsOld, up.k) * 100) + '%' })]
    ];
    return `<div class="m-insights">${items.map(([a, b]) => `<div class="card m-insight"><strong>${esc(a)}</strong><p>${esc(b)}</p></div>`).join('')}</div>`;
  }

  function trend(d, m) {
    const tn = d.goalsNew.reduce((a, g) => a + g.n, 0), to = d.goalsOld.reduce((a, g) => a + g.n, 0);
    return block(t('gdemo.trendTitle'), t('gdemo.trendHint'), table([t('gdemo.goal'), t('gdemo.old'), t('gdemo.new')],
      d.goalsOld.map((g) => { const n = d.goalsNew.find((x) => x.k === g.k)?.n || 0; return [goalName(g.k), m === 'pct' ? pct(g.n, to) : num(g.n), m === 'pct' ? pct(n, tn) : num(n)]; })));
  }

  function draw() {
    const d = gymDemoData({ days: st.days, unit: st.unit }), m = st.mode, k = d.kpi, L = lang();
    const why = (r) => (r.why === 'absent' ? t('gdemo.whyAbsent', { n: r.last }) : r.why === 'newbie' ? t('gdemo.whyNew')
      : t('gdemo.whyDrop', { a: r.before.toFixed(1).replace('.', L === 'en' ? '.' : ','), b: r.now.toFixed(1).replace('.', L === 'en' ? '.' : ',') }));
    app.classList.remove('side-collapsed');
    app.innerHTML = `<div class="admin-wrap">
      <header class="admin-top demo-top">
        <div class="brand"><img class="brand-img" src="icons/icon-192.png" alt="" width="30" height="30"><span class="chip chip-accent">${icon('info')}${esc(t('gdemo.badge'))}</span></div>
        <div class="demo-actions">${locked ? '' : `<button type="button" class="btn btn-sm" data-lock title="${esc(t('gdemo.lockHint'))}" aria-label="${esc(t('gdemo.lock'))}">${icon('lock')}<span>${esc(t('gdemo.lock'))}</span></button>`}
        <button type="button" class="btn btn-sm btn-ghost" data-exit aria-label="${esc(t(locked ? 'gdemo.exit' : 'gdemo.back'))}">${locked ? esc(t('gdemo.exit')) : `<span class="only-lg">${esc(t('gdemo.back'))}</span><span class="only-sm">${esc(t('gdemo.backShort'))}</span>`}</button></div>
      </header>
      <main class="admin-main"><section class="screen m-wrap">
        <header class="screen-head"><span class="eyebrow">${esc(t('gdemo.eyebrow'))}</span><h1>${esc(t('gdemo.title'))}</h1><p class="muted">${esc(t('gdemo.sub'))}</p></header>
        <div class="m-filters">${seg('days', [[28, t('metrics.w4')], [84, t('metrics.w12')], [182, t('metrics.w26')]], st.days)}
          <select class="input" data-unit aria-label="${esc(t('gdemo.unit'))}"><option value="all">${esc(t('gdemo.allUnits'))}</option>${DEMO_UNITS.map((u) => `<option value="${u.id}" ${st.unit === u.id ? 'selected' : ''}>${esc(u.name[L])}</option>`).join('')}</select>
          ${seg('mode', [['abs', t('metrics.abs')], ['pct', '%']], m)}</div>
        ${insights(d)}
        <div class="kpis admin-kpis">
          ${kpiCard(t('gdemo.kActive'), num(k.accounts), t('gdemo.newIn', { n: num(k.signups) }))}
          ${kpiRatio(t('gdemo.kRisk'), k.risk, k.accounts, m, '', t('gdemo.members'))}
          ${kpiCard(t('gdemo.kFee'), money(k.riskFee), t('gdemo.perMonth'))}
          ${kpiRatio(t('gdemo.kCancel'), k.cancels, k.activeStart + k.signups, m, '', t('gdemo.members'))}
          ${kpiRatio(t('metrics.kGoal'), k.goal_met, k.goal_base, m, t('metrics.kGoalHint'), t('metrics.personWeeks'))}
          ${kpiRatio(t('metrics.kAdh'), k.adh_done, k.adh_base, m, t('metrics.kAdhHint'), t('metrics.planned'))}
          ${kpiRatio(t('metrics.kTrained'), k.trained, k.accounts, m, '', t('gdemo.members'))}
          ${kpiCard(t('metrics.kPres'), num(k.presences), t('metrics.inPeriod'))}
        </div>
        ${block(t('gdemo.riskTitle', { n: num(k.risk) }), t('gdemo.riskHint'), table([t('gdemo.member'), t('gdemo.reason'), t('gdemo.unit'), t('gdemo.coach'), t('gdemo.fee')],
          d.risks.map((r) => [r.name, why(r), r.unit[L], r.coach || t('gdemo.none'), money(r.fee)]), [1, 2, 3]))}
        <div class="m-grid">
          ${weeklyBlock(d)}${goalWeekBlock(d, m)}
          ${funnelBlock(d, m, tl('gdemo.funnel')).replace(esc(t('metrics.funnelTitle')), esc(t('gdemo.funnelTitle'))).replace(esc(t('metrics.funnelHint')), esc(t('gdemo.funnelHint')))}
          ${retentionBlock(d, m)}
          ${block(t('gdemo.eqTitle'), t('gdemo.eqHint'), bars(d.equip.map((q) => ({ label: t('gdemo.eqRow', { e: t('gdemo.eq.' + q.k), h: q.have }), n: Math.round((q.people / q.have) * 10) / 10 })), 'abs'))}
          ${trend(d, m)}${weekdaysBlock(d, m)}${hoursBlock(d)}
        </div>
        ${block(t('gdemo.coachTitle'), t('gdemo.coachHint'), table([t('gdemo.coach'), t('gdemo.students'), t('metrics.kAdh'), t('gdemo.kept'), t('gdemo.reply'), t('gdemo.kRisk')],
          d.coaches.map((c) => [c.name, num(c.students), pct(c.done, c.plan), m === 'pct' ? pct(c.kept, c.start) : `${num(c.kept)}/${num(c.start)}`, c.reply + ' h', m === 'pct' ? pct(c.risk, c.students) : num(c.risk)])))}
        ${st.unit === 'all' ? block(t('gdemo.unitsTitle'), '', table([t('gdemo.unit'), t('gdemo.kActive'), t('metrics.kPres'), t('metrics.kGoal'), t('gdemo.kRisk')],
          d.units.map((u) => [u.name[L], num(u.accounts), num(u.presences), m === 'pct' ? pct(u.met, u.base) : `${num(u.met)}/${num(u.base)}`, m === 'pct' ? pct(u.risk, u.accounts) : num(u.risk)]))) : ''}
        <p class="setting-hint">${esc(t('gdemo.foot'))}</p>
      </section></main></div>`;
    app.querySelectorAll('[data-d] button').forEach((b) => b.addEventListener('click', () => { const n = b.closest('[data-d]').dataset.d; st[n] = n === 'days' ? Number(b.dataset.v) : b.dataset.v; draw(); }));
    app.querySelector('[data-unit]').addEventListener('change', (e) => { st.unit = e.target.value; draw(); });
    app.querySelector('[data-exit]').addEventListener('click', onExit);
    app.querySelector('[data-lock]')?.addEventListener('click', () => { onLock(); locked = true; draw(); toast(t('gdemo.locked'), 'lock'); });
  }
  draw();
  window.scrollTo({ top: 0 });
}
