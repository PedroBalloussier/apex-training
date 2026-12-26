// Demonstração de academia (modo apresentação): só o admin abre, os dados são fictícios e nada vem do banco.
// Travar (opcional) encerra o acesso do admin: ao sair, pede a senha.
import { t, tl, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { workHeat, stationHeat, bindHeat } from '../ui/heat-view.js';
import { gymDemoData, DEMO_UNITS } from '../data/demo-gym.js';
import { num, pct, kpiCard, kpiRatio, block, bars, table, goalName,
  funnelBlock, retentionBlock, weeklyBlock, goalWeekBlock, weekdaysBlock, hoursBlock } from '../ui/metrics-view.js';

const money = (v) => new Intl.NumberFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);
const lang = () => (getLanguage() === 'en' ? 'en' : 'pt');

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

/** Todo o conteúdo do painel de demonstração: usado na tela e no PDF. */
function demoSections(d, m, units, { day = '', tools = false } = {}) {
  const k = d.kpi, L = lang();
  const why = (r) => (r.why === 'absent' ? t('gdemo.whyAbsent', { n: r.last }) : r.why === 'newbie' ? t('gdemo.whyNew')
    : t('gdemo.whyDrop', { a: r.before.toFixed(1).replace('.', L === 'en' ? '.' : ','), b: r.now.toFixed(1).replace('.', L === 'en' ? '.' : ',') }));
  return `${insights(d)}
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
          ${workHeat(d.heat, m)}${stationHeat(d.heat, m, { day, tools })}
        </div>
        ${block(t('gdemo.coachTitle'), t('gdemo.coachHint'), table([t('gdemo.coach'), t('gdemo.students'), t('metrics.kAdh'), t('gdemo.kept'), t('gdemo.reply'), t('gdemo.kRisk')],
          d.coaches.map((c) => [c.name, num(c.students), pct(c.done, c.plan), m === 'pct' ? pct(c.kept, c.start) : `${num(c.kept)}/${num(c.start)}`, c.reply + ' h', m === 'pct' ? pct(c.risk, c.students) : num(c.risk)])))}
        ${units ? block(t('gdemo.unitsTitle'), '', table([t('gdemo.unit'), t('gdemo.kActive'), t('metrics.kPres'), t('metrics.kGoal'), t('gdemo.kRisk')],
          d.units.map((u) => [u.name[L], num(u.accounts), num(u.presences), m === 'pct' ? pct(u.met, u.base) : `${num(u.met)}/${num(u.base)}`, m === 'pct' ? pct(u.risk, u.accounts) : num(u.risk)]))) : ''}`;
}

export function renderGymDemo(app, { onExit, onLock }) {
  let locked = false;
  const st = { days: 84, unit: 'all', mode: 'pct', day: '' };
  const seg = (name, opts, value) => `<div class="seg" role="group" data-d="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value)}">${esc(l)}</button>`).join('')}</div>`;

  /** Escolha das unidades e do conteúdo. Funciona também com o admin travado: nada vem do banco. */
  function pdfSheet() {
    const L = lang();
    openSheet({
      title: t('ins.demoPdf'),
      content: `<form class="form" novalidate><div class="field"><span class="label">${esc(t('gdemo.unitsTitle'))}</span>
          <label class="x-opt"><input type="checkbox" data-all><strong>${esc(t('gdemo.allUnits'))}</strong></label>
          <div class="x-list">${DEMO_UNITS.map((u) => `<label class="x-opt"><input type="checkbox" data-g="${u.id}" ${st.unit === 'all' || st.unit === u.id ? 'checked' : ''}><span>${esc(u.name[L])}</span></label>`).join('')}</div></div>
        <div class="field" data-pdfonly><span class="label">${esc(t('xpdf.content'))}</span><div class="chips"><label class="x-opt"><input type="radio" name="c" value="full" checked>${esc(t('xpdf.full'))}</label><label class="x-opt"><input type="radio" name="c" value="sum">${esc(t('xpdf.sum'))}</label></div></div>
        <div class="form-error" hidden></div>
        <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button><button type="submit" class="btn btn-primary">${icon('download')}${esc(t('metrics.export'))}</button></div></form>`,
      onMount(sheet, close) {
        const f = sheet.querySelector('form'), all = f.querySelector('[data-all]'), boxes = [...f.querySelectorAll('[data-g]')], err = f.querySelector('.form-error');
        const sync = () => { const n = boxes.filter((b) => b.checked).length; all.checked = n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; f.querySelector('[data-pdfonly]').hidden = n < 2; err.hidden = true; };
        all.addEventListener('change', () => { boxes.forEach((b) => { b.checked = all.checked; }); sync(); });
        f.addEventListener('change', (e) => { if (e.target !== all) sync(); });
        sync();
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const ids = boxes.filter((b) => b.checked).map((b) => b.dataset.g);
          if (!ids.length) { err.textContent = t('ins.errUnit'); err.hidden = false; return; }
          close(); pdf(ids, f.c.value === 'full');
        });
      }
    });
  }

  function pdf(ids, full) {
    const L = lang(), m = st.mode, whole = ids.length === DEMO_UNITS.length, name = (id) => DEMO_UNITS.find((u) => u.id === id).name[L];
    const title = whole ? t('gdemo.allUnits') : ids.map(name).join(', ');
    const fmt = (d) => new Intl.DateTimeFormat(L === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
    const from = new Date(); from.setDate(from.getDate() - st.days + 1);
    const when = `${fmt(from)} – ${fmt(new Date())}`;
    // O selo fica no cabeçalho de uma tabela: o navegador o repete em todas as páginas impressas
    const page = (head, inner, cls = '') => `<section class="pdf-page rep ${cls}"><table class="rep-sealed"><thead><tr><td><div class="rep-seal">${esc(t('gdemo.badge'))} · ${esc(t('ins.fictional'))}</div></td></tr></thead><tbody><tr><td>${head}${inner}</td></tr></tbody></table></section>`;
    app.innerHTML = `<div class="admin-wrap"><header class="admin-top no-print"><button type="button" class="btn btn-sm btn-ghost" data-back>${icon('chevron')}${esc(t('dev.back'))}</button>
        <button type="button" class="btn btn-sm btn-primary" data-print>${icon('download')}${esc(t('pdf.save'))}</button></header>
      <main class="admin-main"><p class="setting-hint no-print" style="margin-bottom:14px">${esc(t('pdf.printHint'))}</p><div class="pdf-doc">
        ${page(`<div class="pdf-brand"><img src="icons/icon-192.png" alt="" width="32" height="32"><strong>Apex</strong></div><h1>${esc(t('gdemo.eyebrow'))}</h1><p class="pdf-meta">${esc(title)} · ${esc(when)}</p><p class="pdf-meta">${esc(t('gdemo.foot'))}</p>`,
          demoSections(gymDemoData({ days: st.days, unit: whole ? 'all' : ids }), m, ids.length > 1))}
        ${full && ids.length > 1 ? ids.map((id) => page(`<h2 class="rep-h1">${esc(name(id))}</h2><p class="pdf-meta">${esc(when)}</p>`, demoSections(gymDemoData({ days: st.days, unit: id }), m, false), 'rep-break')).join('') : ''}
      </div></main></div>`;
    window.scrollTo({ top: 0 });
    app.querySelector('[data-back]').addEventListener('click', draw);
    app.querySelector('[data-print]').addEventListener('click', () => {
      const old = document.title;
      document.title = `Apex - ${t('ins.demoFile')} - ${title} - ${new Date().toLocaleDateString('sv')}`.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '');
      try { window.print(); } catch (e) { /* navegador sem impressão */ }
      setTimeout(() => { document.title = old; }, 1500);
    });
  }

  function draw() {
    const d = gymDemoData({ days: st.days, unit: st.unit }), m = st.mode, L = lang();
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
          ${seg('mode', [['abs', t('metrics.abs')], ['pct', '%']], m)}
          <span class="m-filters-end"><button type="button" class="btn btn-sm btn-primary" data-xpdf>${icon('download')}${esc(t('ins.demoPdf'))}</button></span></div>
        ${demoSections(d, m, st.unit === 'all', { day: st.day, tools: true })}
        <p class="setting-hint">${esc(t('gdemo.foot'))}</p>
      </section></main></div>`;
    app.querySelectorAll('[data-d] button').forEach((b) => b.addEventListener('click', () => { const n = b.closest('[data-d]').dataset.d; st[n] = n === 'days' ? Number(b.dataset.v) : b.dataset.v; draw(); }));
    app.querySelector('[data-unit]').addEventListener('change', (e) => { st.unit = e.target.value; draw(); });
    bindHeat(app, d.heat, m, st);
    app.querySelector('[data-xpdf]').addEventListener('click', pdfSheet);
    app.querySelector('[data-exit]').addEventListener('click', onExit);
    app.querySelector('[data-lock]')?.addEventListener('click', () => { onLock(); locked = true; draw(); toast(t('gdemo.locked'), 'lock'); });
  }
  draw();
  window.scrollTo({ top: 0 });
}
