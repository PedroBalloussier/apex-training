import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { signIn, signUp, errorKey } from '../data/account.js';
import { getSettings, updateSettings } from '../data/settings.js';
import { openDemoSheet } from '../ui/demo-ui.js';
import { passField, bindPassFields, passwordOk } from '../ui/password.js';

let mode = 'signin';

export function renderAuth(root) {
  const s = getSettings();
  root.innerHTML = `
    <div class="auth-wrap">
      <div class="auth-card">
        <div class="auth-brand">
          <div class="brand"><img class="brand-img" src="icons/icon-192.png" alt="" width="30" height="30"><span class="brand-name">${esc(t('app.name'))}</span></div>
          <div class="seg" role="group" aria-label="${esc(t('settings.language'))}">
            <button type="button" data-lang="pt" aria-pressed="${s.language === 'pt'}">PT</button>
            <button type="button" data-lang="en" aria-pressed="${s.language === 'en'}">EN</button>
          </div>
        </div>
        <img class="auth-coach" src="icons/coach.jpg" alt="${esc(t('coach.name'))}" width="720" height="720">
        <div class="auth-head">
          <h1>${esc(t('auth.title'))}</h1>
          <p class="muted">${esc(t('auth.subtitle'))}</p>
        </div>
        <div class="card">
          <div class="seg seg-block" role="tablist" style="margin-bottom:18px">
            <button type="button" role="tab" data-mode="signin" aria-pressed="${mode === 'signin'}">${esc(t('auth.tabSignIn'))}</button>
            <button type="button" role="tab" data-mode="signup" aria-pressed="${mode === 'signup'}">${esc(t('auth.tabSignUp'))}</button>
          </div>
          <form class="form" novalidate>
            ${mode === 'signup' ? `
            <div class="form-row">
              <div class="field"><label for="a-first">${esc(t('profile.firstName'))}</label>
                <input class="input" id="a-first" name="first" maxlength="40" autocomplete="given-name" required></div>
              <div class="field"><label for="a-last">${esc(t('profile.lastName'))}</label>
                <input class="input" id="a-last" name="last" maxlength="60" autocomplete="family-name" required></div>
            </div>` : ''}
            <div class="field"><label for="a-email">${esc(t('auth.email'))}</label>
              <input class="input" id="a-email" name="email" type="email" inputmode="email" autocomplete="email" required></div>
            ${passField({ id: 'a-pass', name: 'password', label: t('auth.password'), autocomplete: mode === 'signup' ? 'new-password' : 'current-password', rules: mode === 'signup' })}
            <div class="form-error" hidden></div>
            <button class="btn btn-primary btn-block" type="submit">${esc(mode === 'signup' ? t('auth.submitSignUp') : t('auth.submitSignIn'))}</button>
            ${mode === 'signin' ? `<p class="form-note">${esc(t('auth.forgot'))}</p>` : ''}
          </form>
        </div>
        <button type="button" class="btn btn-ghost btn-block" data-demo>${icon('chart')}${esc(t('demo.explore'))}</button>
      </div>
    </div>`;

  root.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => updateSettings({ language: b.dataset.lang })));
  root.querySelector('[data-demo]').addEventListener('click', openDemoSheet);
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; renderAuth(root); }));

  const form = root.querySelector('form');
  const errBox = root.querySelector('.form-error');
  const btn = form.querySelector('button[type="submit"]');
  const showErr = (key) => { errBox.textContent = t(key); errBox.hidden = false; };

  bindPassFields(form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.hidden = true;
    const fd = new FormData(form);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    const first = String(fd.get('first') || '').trim().replace(/\s+/g, ' ');
    const last = String(fd.get('last') || '').trim().replace(/\s+/g, ' ');
    if (!email || !password || (mode === 'signup' && (!first || !last))) return showErr('auth.errRequired');
    if (mode === 'signup' && !passwordOk(password)) return showErr('password.errRules');

    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = t('auth.loading');
    try {
      if (mode === 'signup') await signUp({ first, last, email, password });
      else await signIn({ email, password });
      // A troca de tela acontece pelo evento de sessão
    } catch (err) {
      showErr(errorKey(err));
      btn.disabled = false;
      btn.textContent = label;
    }
  });
}
