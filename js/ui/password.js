// Campos de senha: ícone de olho para mostrar/esconder e lista de regras que vai sendo marcada.
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from '../utils/dom.js';

/** Regras: pelo menos 8 caracteres, 1 letra maiúscula e 1 caractere especial. */
export const PASS_RULES = [
  ['len', (s) => s.length >= 8],
  ['upper', (s) => /\p{Lu}/u.test(s)],
  ['special', (s) => /[^\p{L}\p{N}\s]/u.test(s)]
];
export const passwordOk = (s) => PASS_RULES.every(([, fn]) => fn(String(s || '')));

/** HTML de um campo de senha com o olho. `rules` mostra a lista de requisitos embaixo. */
export function passField({ id, name, label, autocomplete = 'current-password', rules = false }) {
  return `<div class="field"><label for="${esc(id)}">${esc(label)}</label>
    <div class="pass-wrap"><input class="input" id="${esc(id)}" name="${esc(name)}" type="password" autocomplete="${esc(autocomplete)}" required>
      <button type="button" class="pass-toggle" data-pass="${esc(id)}" aria-label="${esc(t('auth.showPass'))}" aria-pressed="false">${icon('eye')}</button></div>
    ${rules ? `<ul class="pass-rules" data-rules="${esc(id)}">${PASS_RULES.map(([k]) => `<li data-rule="${k}">${icon('check')}<span>${esc(t('password.rule.' + k))}</span></li>`).join('')}</ul>` : ''}
  </div>`;
}

/** Liga todos os olhos e listas de regras dentro de `root`. */
export function bindPassFields(root) {
  root.querySelectorAll('[data-pass]').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      const input = root.querySelector('#' + CSS.escape(btn.dataset.pass)) || btn.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.innerHTML = icon(show ? 'eyeOff' : 'eye');
      btn.setAttribute('aria-pressed', String(show));
      btn.setAttribute('aria-label', t(show ? 'auth.hidePass' : 'auth.showPass'));
      input.focus();
    });
  });
  root.querySelectorAll('[data-rules]').forEach((list) => {
    const input = root.querySelector('#' + CSS.escape(list.dataset.rules));
    const update = () => {
      const v = input.value;
      PASS_RULES.forEach(([k, fn]) => list.querySelector(`[data-rule="${k}"]`).classList.toggle('ok', fn(v)));
    };
    input.addEventListener('input', update);
    update();
  });
}
