// Área de admin (rota escondida). Pede e-mail e senha de novo e confere a função "admin" no servidor.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { toast, openSheet } from '../ui/feedback.js';
import { supabase } from '../data/supabase.js';
import { getUser, getSession, signIn, errorKey, refreshAccess } from '../data/account.js';
import { demoActive } from '../data/demo.js';
import { passField, bindPassFields } from '../ui/password.js';
import { tabMetrics } from './admin-metrics.js';

export const ADMIN_HASH = 'adminApexBalloussier';
const AUTH_KEY = 'apex:admin-auth';
const AUTH_TTL = 30 * 60 * 1000;
const FEATURES = ['party', 'hall', 'buddy', 'personal', 'personal_signup', 'demo'];

export async function rpc(name, args = {}) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

function authed() {
  try {
    const v = JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null');
    return v && v.u === getUser()?.id && Date.now() - v.at < AUTH_TTL;
  } catch (e) { return false; }
}
const setAuthed = () => { try { sessionStorage.setItem(AUTH_KEY, JSON.stringify({ u: getUser().id, at: Date.now() })); } catch (e) {} };
const clearAuthed = () => { try { sessionStorage.removeItem(AUTH_KEY); } catch (e) {} };

const fmtDate = (iso, withTime = false) => (iso ? new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR',
  withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso)) : '—');

/** "hoje, 17:54", "ontem, 09:10" ou a data com hora. */
function fmtSeen(iso) {
  if (!iso) return '—';
  const d = new Date(iso), loc = getLanguage() === 'en' ? 'en-GB' : 'pt-BR';
  const mid = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const ago = Math.round((mid(new Date()) - mid(d)) / 864e5);
  const time = new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit' }).format(d);
  return `${ago === 0 ? t('admin.today') : ago === 1 ? t('admin.yesterday') : fmtDate(iso)}, ${time}`;
}

export function adminError(err) {
  const m = String((err && err.message) || err).toLowerCase();
  if (m.includes('not_master')) return 'admin.errMaster';
  if (m.includes('not_admin')) return 'admin.errAccess';
  if (m.includes('protected')) return 'admin.errProtected';
  if (m.includes('self')) return 'admin.errSelf';
  return 'auth.errGeneric';
}

function frame(app, inner) {
  app.classList.remove('side-collapsed');
  app.innerHTML = `<div class="admin-wrap">
    <header class="admin-top">
      <div class="brand"><img class="brand-img" src="icons/icon-192.png" alt="" width="30" height="30">
        <span class="brand-name">${esc(t('app.name'))}</span><span class="chip chip-accent">${icon('shield')}${esc(t('admin.badge'))}</span></div>
      <a class="btn btn-sm btn-ghost" href="#hoje" data-leave>${esc(t('admin.backToApp'))}</a>
    </header>
    <main class="admin-main">${inner}</main>
  </div>`;
}

function loginForm(app, { reauth }) {
  const email = reauth ? (getUser()?.email || '') : '';
  frame(app, `<div class="card admin-login">
      <div class="empty-icon">${icon('shield')}</div>
      <h1>${esc(t('admin.loginTitle'))}</h1>
      <p class="muted">${esc(reauth ? t('admin.reauthText') : t('admin.loginText'))}</p>
      <form class="form" novalidate>
        <div class="field"><label for="a-email">${esc(t('auth.email'))}</label>
          <input class="input" id="a-email" name="email" type="email" autocomplete="username" value="${esc(email)}" ${reauth ? 'readonly' : ''}></div>
        ${passField({ id: 'a-pass', name: 'password', label: t('auth.password') })}
        <div class="form-error" hidden></div>
        <button class="btn btn-primary btn-block" type="submit">${esc(t('admin.enter'))}</button>
      </form>
    </div>`);
  const form = app.querySelector('form');
  const err = form.querySelector('.form-error');
  bindPassFields(form);
  (reauth ? form.password : form.email).focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      await signIn({ email: String(form.email.value).trim(), password: form.password.value });
      // signIn pode trocar a sessão; o app redesenha esta rota sozinho quando o usuário muda
      if (getUser() && getUser().email.toLowerCase() === String(form.email.value).trim().toLowerCase()) {
        setAuthed();
        renderAdmin(app);
      } else {
        setTimeout(() => { setAuthed(); renderAdmin(app); }, 400);
      }
    } catch (x) {
      err.textContent = t(errorKey(x)); err.hidden = false; btn.disabled = false;
      form.password.value = '';
    }
  });
}

/* ---------- Abas ---------- */
async function tabApprovals(box, ctx) {
  const status = ctx.pStatus || 'pending';
  box.innerHTML = `<div class="seg" role="group" data-pstatus>
      ${['pending', 'approved', 'rejected', 'revoked'].map((s) => `<button type="button" data-v="${s}" aria-pressed="${s === status}">${esc(t('admin.pst.' + s))}</button>`).join('')}
    </div><div data-list class="admin-list"><div class="spinner"></div></div>`;
  box.querySelectorAll('[data-pstatus] button').forEach((b) => b.addEventListener('click', () => { ctx.pStatus = b.dataset.v; tabApprovals(box, ctx); }));
  let rows;
  try { rows = await rpc('admin_personals', { p_status: status }); } catch (x) { box.querySelector('[data-list]').innerHTML = `<p class="muted">${esc(t(adminError(x)))}</p>`; return; }
  const list = box.querySelector('[data-list]');
  if (!rows.length) { list.innerHTML = `<p class="muted">${esc(t('admin.noneHere'))}</p>`; return; }
  const country = (c) => (c ? t('personal.country.' + c) : '—');
  list.innerHTML = rows.map((r) => `<div class="card admin-item" data-u="${esc(r.user_id)}">
      <div class="admin-item-head"><div><strong>${esc(r.full_name)}</strong><span class="muted">${esc(r.email)}${r.name && r.name !== r.full_name ? ' · ' + esc(r.name) : ''}</span></div>
        <span class="chip">${esc(t('admin.pst.' + r.status))}</span></div>
      <dl class="admin-dl">
        <dt>${esc(t('personal.registry'))}</dt><dd>${esc(r.registry || '—')} · ${esc(country(r.country))}</dd>
        <dt>${esc(t('personal.specialties'))}</dt><dd>${esc(r.specialties || '—')}</dd>
        ${r.bio ? `<dt>${esc(t('personal.bio'))}</dt><dd>${esc(r.bio)}</dd>` : ''}
        <dt>${esc(t('personal.proof'))}</dt><dd>${r.proof_url && /^https?:\/\//i.test(r.proof_url) ? `<a href="${esc(r.proof_url)}" target="_blank" rel="noopener noreferrer">${esc(t('admin.openProof'))}</a>` : esc(r.proof_url || t('admin.noProof'))}</dd>
        <dt>${esc(t('admin.requested'))}</dt><dd>${esc(fmtDate(r.created_at, true))}</dd>
        ${r.status === 'approved' ? `<dt>${esc(t('admin.students'))}</dt><dd>${r.students}</dd>` : ''}
        ${r.reason ? `<dt>${esc(t('admin.reason'))}</dt><dd>${esc(r.reason)}</dd>` : ''}
      </dl>
      <div class="admin-actions">
        ${r.status !== 'approved' ? `<button class="btn btn-sm btn-primary" data-act="approve">${icon('check')}${esc(t('admin.approve'))}</button>` : ''}
        ${r.status === 'pending' ? `<button class="btn btn-sm btn-danger" data-act="reject">${esc(t('admin.reject'))}</button>` : ''}
        ${r.status === 'approved' ? `<button class="btn btn-sm btn-danger" data-act="revoke">${esc(t('admin.revoke'))}</button>` : ''}
      </div>
    </div>`).join('');
  list.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    const r = rows.find((x) => x.user_id === b.closest('[data-u]').dataset.u);
    const action = b.dataset.act;
    const doIt = async (reason, close) => {
      try { await rpc('admin_personal_review', { p_user: r.user_id, p_action: action, p_reason: reason || null }); if (close) close(); toast(t('admin.done.' + action)); ctx.reload(); }
      catch (x) { toast(t(adminError(x)), 'info'); }
    };
    if (action === 'approve') return doIt(null);
    reasonSheet(t('admin.' + action + 'Title', { n: r.full_name }), t('admin.' + action), doIt);
  }));
}

function reasonSheet(title, okLabel, onOk) {
  openSheet({
    title,
    content: `<form class="form" novalidate>
      <div class="field"><label for="a-reason">${esc(t('admin.reasonLabel'))}</label>
        <textarea class="input textarea" id="a-reason" name="reason" maxlength="300" rows="3"></textarea></div>
      <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
      <button type="submit" class="btn btn-danger">${esc(okLabel)}</button></div></form>`,
    onMount(sheet, close) {
      sheet.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); onOk(e.target.reason.value.trim(), close); });
    }
  });
}

async function tabUsers(box, ctx) {
  const sort = ctx.sort || 'seen';
  box.innerHTML = `<form class="form inline-form" data-search novalidate>
      <input class="input" name="q" value="${esc(ctx.q || '')}" placeholder="${esc(t('admin.searchPh'))}" autocomplete="off">
      <button class="btn" type="submit">${esc(t('admin.search'))}</button></form>
    <div class="user-sort"><label for="u-sort">${esc(t('admin.sort'))}</label><select class="input" id="u-sort">
      ${['seen', 'new'].map((k) => `<option value="${k}" ${sort === k ? 'selected' : ''}>${esc(t('admin.sortBy.' + k))}</option>`).join('')}</select>
      <span class="setting-hint">${esc(t('admin.seenHint'))}</span></div>
    <div data-list class="admin-list"><div class="spinner"></div></div>`;
  box.querySelector('[data-search]').addEventListener('submit', (e) => { e.preventDefault(); ctx.q = e.target.q.value.trim(); tabUsers(box, ctx); });
  box.querySelector('#u-sort').addEventListener('change', (e) => { ctx.sort = e.target.value; tabUsers(box, ctx); });
  let rows;
  try { rows = await rpc('admin_users', { p_q: ctx.q || '', p_limit: 200, p_sort: sort }); } catch (x) { box.querySelector('[data-list]').innerHTML = `<p class="muted">${esc(t(adminError(x)))}</p>`; return; }
  renderUserRows(box.querySelector('[data-list]'), rows, ctx);
  let deleted = [];
  try { deleted = (await rpc('admin_deleted_ids')) || []; } catch (x) { deleted = []; }
  if (deleted.length) {
    box.insertAdjacentHTML('beforeend', `<div class="card"><div class="card-head"><span class="eyebrow">${esc(t('admin.deletedIds'))} · ${deleted.length}</span></div>
      <p class="setting-hint">${esc(t('admin.deletedIdsHint'))}</p>
      <ul class="person-list">${deleted.map((d) => `<li class="person-row"><div class="person-text"><strong class="num">#${esc(d.public_id)}</strong>
        <span>${esc(t('admin.deletedOn', { d: fmtDate(d.deleted_at) }))}</span></div></li>`).join('')}</ul></div>`);
  }
}

function renderUserRows(list, rows, ctx) {
  if (!rows.length) { list.innerHTML = `<p class="muted">${esc(t('admin.noneHere'))}</p>`; return; }
  const me = getUser()?.id;
  list.innerHTML = `<div class="card"><ul class="person-list">${rows.map((r) => `<li class="person-row" data-u="${esc(r.user_id)}">
      <div class="person-text"><strong>${esc(r.name || r.email)}</strong>
        <span>${esc((r.public_id ? '#' + r.public_id + ' · ' : '') + r.email)}</span>
        <span>${esc(t('admin.joined', { d: fmtDate(r.created_at) }))} · ${esc(t('admin.lastSeen', { d: fmtSeen(r.last_seen) }))}</span></div>
      <div class="person-actions">
        ${r.role ? `<span class="chip chip-accent">${esc(t('admin.role.' + r.role))}</span>` : ''}
        ${r.personal_status === 'approved' ? `<span class="chip">${esc(t('admin.personal'))}</span>` : ''}
        ${r.blocked ? `<span class="chip chip-danger">${esc(t('admin.blocked'))}</span>` : ''}
        ${r.user_id !== me && r.role !== 'master' ? `<button class="icon-btn" data-menu aria-label="${esc(t('friends.options'))}">${icon('more')}</button>` : ''}
      </div></li>`).join('')}</ul></div>`;
  list.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', () => {
    const r = rows.find((x) => x.user_id === b.closest('[data-u]').dataset.u);
    userMenu(r, ctx);
  }));
}

function userMenu(r, ctx) {
  const master = ctx.role === 'master';
  openSheet({
    title: r.name || r.email,
    content: `<p class="muted">${esc(r.email)}</p><div class="sheet-list">
      ${master ? (r.role === 'admin'
        ? `<button class="btn btn-block" data-a="unadmin">${icon('shield')}${esc(t('admin.removeAdmin'))}</button>`
        : `<button class="btn btn-block" data-a="admin">${icon('shield')}${esc(t('admin.makeAdmin'))}</button>`) : ''}
      ${r.blocked ? `<button class="btn btn-block" data-a="unblock">${esc(t('admin.unblock'))}</button>`
        : `<button class="btn btn-block btn-danger" data-a="block">${icon('eyeOff')}${esc(t('admin.block'))}</button>`}
      ${!r.role ? `<button class="btn btn-block btn-danger" data-a="delete">${icon('trash')}${esc(t('admin.delete'))}</button>
        <p class="setting-hint">${esc(t('admin.deleteHint'))}</p>` : ''}
    </div>`,
    onMount(sheet, close) {
      const run = async (fn, msg) => { try { await fn(); close(); toast(t(msg)); ctx.reload(); } catch (x) { toast(t(adminError(x)), 'info'); } };
      sheet.querySelector('[data-a="admin"]')?.addEventListener('click', () => run(() => rpc('admin_set_role', { p_user: r.user_id, p_role: 'admin' }), 'admin.done.admin'));
      sheet.querySelector('[data-a="unadmin"]')?.addEventListener('click', () => run(() => rpc('admin_set_role', { p_user: r.user_id, p_role: null }), 'admin.done.unadmin'));
      sheet.querySelector('[data-a="unblock"]')?.addEventListener('click', () => run(() => rpc('admin_block', { p_user: r.user_id, p_block: false, p_reason: null }), 'admin.done.unblock'));
      sheet.querySelector('[data-a="block"]')?.addEventListener('click', () => { close(); reasonSheet(t('admin.blockTitle', { n: r.name || r.email }), t('admin.block'), async (reason, c2) => {
        try { await rpc('admin_block', { p_user: r.user_id, p_block: true, p_reason: reason || null }); c2(); toast(t('admin.done.block')); ctx.reload(); } catch (x) { toast(t(adminError(x)), 'info'); }
      }); });
      sheet.querySelector('[data-a="delete"]')?.addEventListener('click', () => { close(); confirmDelete(r, ctx); });
    }
  });
}

function confirmDelete(r, ctx) {
  openSheet({
    title: t('admin.deleteTitle'),
    content: `<p class="muted">${esc(t('admin.deleteText', { e: r.email }))}</p>
      <form class="form" novalidate><input class="input" name="c" autocomplete="off" placeholder="${esc(r.email)}">
      <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
      <button type="submit" class="btn btn-danger" disabled>${esc(t('admin.delete'))}</button></div></form>`,
    onMount(sheet, close) {
      const f = sheet.querySelector('form'); const btn = f.querySelector('[type="submit"]');
      f.c.addEventListener('input', () => { btn.disabled = f.c.value.trim().toLowerCase() !== r.email.toLowerCase(); });
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); btn.disabled = true;
        try { await rpc('admin_delete_user', { p_user: r.user_id }); close(); toast(t('admin.done.delete')); ctx.reload(); }
        catch (x) { toast(t(adminError(x)), 'info'); btn.disabled = false; }
      });
    }
  });
}

async function tabAdmins(box, ctx) {
  box.innerHTML = `<p class="muted">${esc(t('admin.adminsHint'))}</p><div data-list class="admin-list"><div class="spinner"></div></div>`;
  let rows;
  try { rows = (await rpc('admin_users', { p_q: '', p_limit: 500 })).filter((r) => r.role); } catch (x) { box.querySelector('[data-list]').innerHTML = `<p class="muted">${esc(t(adminError(x)))}</p>`; return; }
  renderUserRows(box.querySelector('[data-list]'), rows, ctx);
}

async function tabSettings(box, ctx) {
  box.innerHTML = '<div class="spinner"></div>';
  const { data } = await supabase.from('app_config').select('value').eq('key', 'features').maybeSingle();
  const f = { ...((data && data.value) || {}) };
  box.innerHTML = `<div class="card">${FEATURES.map((k) => `<label class="toggle-row">
      <span><strong>${esc(t('admin.feat.' + k))}</strong><span class="setting-hint">${esc(t('admin.featHint.' + k))}</span></span>
      <input type="checkbox" data-f="${k}" ${f[k] !== false ? 'checked' : ''}></label>`).join('')}</div>`;
  box.querySelectorAll('[data-f]').forEach((c) => c.addEventListener('change', async () => {
    const next = { ...f, [c.dataset.f]: c.checked };
    c.disabled = true;
    try { await rpc('admin_config_set', { p_key: 'features', p_value: next }); Object.assign(f, next); toast(t('admin.saved')); refreshAccess(); }
    catch (x) { c.checked = !c.checked; toast(t(adminError(x)), 'info'); }
    c.disabled = false;
  }));
}

async function tabLog(box) {
  box.innerHTML = '<div class="spinner"></div>';
  let rows;
  try { rows = await rpc('admin_logs', { p_limit: 150 }); } catch (x) { box.innerHTML = `<p class="muted">${esc(t(adminError(x)))}</p>`; return; }
  if (!rows.length) { box.innerHTML = `<p class="muted">${esc(t('admin.noneHere'))}</p>`; return; }
  const act = (a) => { const k = 'admin.act.' + a; const v = t(k); return v === k ? a : v; };
  box.innerHTML = `<div class="card"><ul class="person-list">${rows.map((r) => `<li class="person-row"><div class="person-text">
      <strong>${esc(act(r.action))}${r.target_label ? ' · ' + esc(r.target_label) : ''}</strong>
      <span>${esc(fmtDate(r.created_at, true))} · ${esc(r.admin_email || '—')}</span>
      ${r.details && r.details.reason ? `<span>${esc(t('admin.reason'))}: ${esc(r.details.reason)}</span>` : ''}
    </div></li>`).join('')}</ul></div>`;
}

const TABS = [
  ['metrics', tabMetrics], ['approvals', tabApprovals], ['users', tabUsers], ['admins', tabAdmins, true], ['settings', tabSettings], ['log', tabLog]
];

async function dashboard(app, role) {
  const ctx = { role, tab: sessionStorage.getItem('apex:admin-tab') || 'metrics' };
  let ov = {};
  try { ov = await rpc('admin_overview'); } catch (e) { ov = {}; }
  const kpi = (label, v) => `<div class="kpi"><span class="kpi-label">${esc(label)}</span><span class="kpi-value num">${esc(String(v ?? '—'))}</span></div>`;
  const tabs = TABS.filter(([, , m]) => !m || role === 'master');
  if (!tabs.some(([k]) => k === ctx.tab)) ctx.tab = 'metrics';
  frame(app, `<section class="screen">
      <header class="screen-head"><span class="eyebrow">${esc(t('admin.role.' + role))} · ${esc(getUser().email)}</span>
        <h1>${esc(t('admin.title'))}</h1></header>
      <div class="kpis admin-kpis kpis-5">${kpi(t('admin.kUsers'), ov.users)}${kpi(t('admin.kActive'), ov.active7)}${kpi(t('admin.kTrained7'), ov.trained7)}${kpi(t('admin.kPending'), ov.pending)}${kpi(t('admin.kPersonals'), ov.personals)}</div>
      <div class="admin-tabs" role="tablist">${tabs.map(([k]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === ctx.tab}">${esc(t('admin.tab.' + k))}${k === 'approvals' && ov.pending ? ` <span class="bell-badge inline num">${ov.pending}</span>` : ''}</button>`).join('')}</div>
      <div data-tabbox></div>
      <button class="btn btn-ghost btn-sm" data-logout style="justify-self:start">${esc(t('admin.lock'))}</button>
    </section>`);
  const box = app.querySelector('[data-tabbox]');
  const show = () => {
    app.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === ctx.tab)));
    try { sessionStorage.setItem('apex:admin-tab', ctx.tab); } catch (e) {}
    const fn = tabs.find(([k]) => k === ctx.tab)[1];
    fn(box, ctx);
  };
  ctx.reload = show;
  // Demonstração de academia: volta direto às métricas; "Travar" encerra o acesso do admin e sair passa a pedir a senha
  ctx.present = async () => {
    const { renderGymDemo } = await import('./admin-demo.js');
    renderGymDemo(app, { onExit: () => renderAdmin(app), onLock: clearAuthed });
  };
  app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { ctx.tab = b.dataset.tab; show(); }));
  app.querySelector('[data-logout]').addEventListener('click', () => { clearAuthed(); location.hash = '#hoje'; });
  show();
}

export async function renderAdmin(app) {
  if (demoActive()) {
    frame(app, `<div class="card"><div class="empty"><div class="empty-icon">${icon('shield')}</div><h3>${esc(t('admin.demo'))}</h3></div></div>`);
    return;
  }
  if (!getSession()) return loginForm(app, { reauth: false });
  if (!authed()) return loginForm(app, { reauth: true });
  frame(app, '<div class="center-state"><div class="spinner"></div></div>');
  let role = null;
  try { role = await rpc('admin_me'); } catch (e) { role = null; }
  if (!role) {
    frame(app, `<div class="card"><div class="empty"><div class="empty-icon">${icon('shield')}</div>
      <h3>${esc(t('admin.noAccess'))}</h3><p>${esc(t('admin.noAccessText'))}</p>
      <a class="btn" href="#hoje">${esc(t('admin.backToApp'))}</a></div></div>`);
    clearAuthed();
    return;
  }
  return dashboard(app, role);
}

/** 3 toques no ícone, com menos de 1 s entre eles, abrem a área de admin. */
export function bindTripleTap(el) {
  if (!el) return;
  let n = 0, last = 0;
  el.addEventListener('click', () => {
    const now = Date.now();
    n = now - last < 1000 ? n + 1 : 1;
    last = now;
    if (n >= 3) { n = 0; location.hash = '#' + ADMIN_HASH; }
  });
}
