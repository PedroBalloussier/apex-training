import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { getProfile, saveProfile, profileComplete, getActivePlan } from '../data/account.js';
import { getSettings } from '../data/settings.js';
import { weightToUser, weightFromUser, lengthToUser, lengthFromUser } from '../utils/units.js';
import { toast } from '../ui/feedback.js';
import { gymSuggestions, syncBuddy } from '../data/social.js';
import { copyId } from './friends.js';
import { icon } from '../ui/icons.js';
import { getUser } from '../data/account.js';
import { avatarInner, avatarSvg, defaultAvatarIndex } from '../ui/avatars.js';
import { setPersonCard } from '../ui/people.js';
import { uploadAvatar, removeAvatar } from '../data/avatar-upload.js';
import { openSheet } from '../ui/feedback.js';

export default {
  render(el) {
    const p = getProfile() || {};
    const s = getSettings();
    const onboarding = !profileComplete(p);
    const h = p.height_cm ? lengthToUser(Number(p.height_cm), s.lengthUnit) : '';
    const w = p.weight_kg ? weightToUser(Number(p.weight_kg), s.weightUnit) : '';
    const uid = getUser().id;
    const sexOpt = (v) => `<button type="button" class="chip-btn" data-sex="${v}" aria-pressed="${p.sex === v}">${esc(t('profile.' + v))}</button>`;

    el.innerHTML = `
      <section class="screen wizard">
        <header class="screen-head">
          <span class="eyebrow">${esc(onboarding ? t('triage.step', { n: 1, t: 2 }) : t('profile.eyebrow'))}</span>
          <h1>${esc(t('profile.title'))}</h1>
          <p class="muted">${esc(t('profile.subtitle'))}</p>
        </header>
        <div class="card">
          <form class="form" novalidate>
            <div class="avatar-edit">
              <span class="avatar xl art" data-me-av>${avatarInner(uid, p)}</span>
              <div class="avatar-edit-actions">
                <div class="chips">
                  <button type="button" class="btn btn-sm" data-photo>${icon('camera')}${esc(p.avatar_url ? t('photo.change') : t('photo.add'))}</button>
                  ${p.avatar_url ? `<button type="button" class="btn btn-sm btn-ghost" data-photo-remove>${esc(t('photo.remove'))}</button>`
                    : `<button type="button" class="btn btn-sm btn-ghost" data-avatar-pick>${icon('swap')}${esc(t('photo.pickAvatar'))}</button>`}
                </div>
                <span class="setting-hint">${esc(t('photo.hint'))}</span>
              </div>
              <input type="file" accept="image/*" data-photo-input hidden>
            </div>
            <div class="form-row">
              <div class="field"><label for="p-first">${esc(t('profile.firstName'))}</label>
                <input class="input" id="p-first" name="first" maxlength="40" value="${esc(p.first_name || (!p.last_name && p.name ? p.name : '') || '')}" autocomplete="given-name"></div>
              <div class="field"><label for="p-last">${esc(t('profile.lastName'))}</label>
                <input class="input ${p.first_name && !p.last_name ? 'needs' : ''}" id="p-last" name="last" maxlength="60" value="${esc(p.last_name || '')}" autocomplete="family-name"></div>
            </div>
            <div class="field"><label for="p-birth">${esc(t('profile.birth'))}</label>
              <input class="input" id="p-birth" name="birth" type="date" value="${esc(p.birth_date || '')}" max="${new Date().toISOString().slice(0, 10)}"></div>
            <div class="field"><span class="label">${esc(t('profile.sex'))}</span>
              <div class="chips">${sexOpt('female')}${sexOpt('male')}${sexOpt('other')}</div></div>
            <div class="form-row">
              <div class="field"><label for="p-height">${esc(t('profile.height'))}</label>
                <div class="input-unit"><input class="input num" id="p-height" name="height" type="number" inputmode="decimal" step="0.1" value="${esc(h)}"><span>${esc(s.lengthUnit)}</span></div></div>
              <div class="field"><label for="p-weight">${esc(t('profile.weight'))}</label>
                <div class="input-unit"><input class="input num" id="p-weight" name="weight" type="number" inputmode="decimal" step="0.1" value="${esc(w)}"><span>${esc(s.weightUnit)}</span></div></div>
            </div>
            <div class="form-section">
              <span class="eyebrow">${esc(t('profile.social'))}</span>
              ${p.public_id ? `<div class="setting-row" style="padding-top:0">
                <div class="setting-text"><span class="setting-label">${esc(t('profile.yourId'))}</span><span class="setting-hint">${esc(t('profile.idHint'))}</span></div>
                <button type="button" class="btn btn-sm" data-copy-id><span class="num">#${esc(p.public_id)}</span>${icon('copy')}</button></div>` : ''}
              <div class="field"><label for="p-gym">${esc(t('profile.gym'))}</label>
                <input class="input" id="p-gym" name="gym" maxlength="60" value="${esc(p.gym || '')}" list="gym-list" autocomplete="off" placeholder="${esc(t('profile.gymPh'))}">
                <datalist id="gym-list"></datalist>
                <span class="setting-hint">${esc(t('profile.gymHint'))}</span></div>
              <label class="toggle-row">
                <span><strong>${esc(t('buddy.shareLabel'))}</strong><span class="setting-hint">${esc(t('buddy.shareHint'))}</span></span>
                <input type="checkbox" name="buddy" ${p.buddy_share ? 'checked' : ''}>
              </label>
            </div>
            <div class="form-error" hidden></div>
            <button class="btn btn-primary btn-block" type="submit">${esc(onboarding ? t('profile.save') : t('profile.saveOnly'))}</button>
          </form>
        </div>
      </section>`;

    let sex = p.sex || null;
    const meAv = el.querySelector('[data-me-av]');
    const preview = () => { meAv.innerHTML = avatarInner(uid, { ...getProfile(), sex }); };
    el.querySelectorAll('[data-sex]').forEach((b) => b.addEventListener('click', () => {
      sex = b.dataset.sex;
      el.querySelectorAll('[data-sex]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      preview();
    }));

    // Foto e avatar: salvam na hora, sem esperar o botão Salvar
    const refreshCard = (row) => setPersonCard(uid, { avatar_url: row.avatar_url, sex: row.sex, avatar_seed: row.avatar_seed });
    const keepForm = () => { const v = Object.fromEntries(new FormData(el.querySelector('form'))); return v; };
    const rerender = (v) => {
      this.render(el);
      const f = el.querySelector('form');
      for (const [k, val] of Object.entries(v)) if (f.elements[k] && f.elements[k].type !== 'checkbox' && f.elements[k].type !== 'file') f.elements[k].value = val;
    };
    const fileIn = el.querySelector('[data-photo-input]');
    el.querySelector('[data-photo]').addEventListener('click', () => fileIn.click());
    fileIn.addEventListener('change', async () => {
      const file = fileIn.files && fileIn.files[0];
      if (!file) return;
      const v = keepForm();
      meAv.classList.add('loading');
      try { const row = await uploadAvatar(file); refreshCard(row); toast(t('photo.saved')); rerender(v); }
      catch (x) { meAv.classList.remove('loading'); toast(t('photo.error'), 'info'); }
    });
    el.querySelector('[data-photo-remove]')?.addEventListener('click', async () => {
      const v = keepForm();
      try { const row = await removeAvatar(); refreshCard(row); toast(t('photo.removed')); rerender(v); }
      catch (x) { toast(t('auth.errGeneric'), 'info'); }
    });
    el.querySelector('[data-avatar-pick]')?.addEventListener('click', () => {
      const g = sex === 'male' || sex === 'female' ? sex : 'other';
      const cur = Number.isInteger(getProfile()?.avatar_seed) ? getProfile().avatar_seed : defaultAvatarIndex(uid);
      openSheet({
        title: t('photo.pickTitle'),
        content: `<p class="muted">${esc(t('photo.pickText'))}</p>
          <div class="avatar-grid">${[0, 1, 2, 3, 4, 5].map((i) => `<button type="button" class="avatar-opt" data-i="${i}" aria-pressed="${i === cur}" aria-label="${esc(t('photo.option', { n: i + 1 }))}">${avatarSvg(g, i)}</button>`).join('')}</div>`,
        onMount(sheet, close) {
          sheet.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', async () => {
            const v = keepForm();
            try {
              const row = await saveProfile({ avatar_seed: Number(b.dataset.i), ...(sex && sex !== getProfile()?.sex ? { sex } : {}) });
              refreshCard(row); close(); toast(t('photo.avatarSaved')); rerender(v);
            } catch (x) { toast(t('auth.errGeneric'), 'info'); }
          }));
        }
      });
    });

    const form = el.querySelector('form');
    el.querySelector('[data-copy-id]')?.addEventListener('click', () => copyId(p.public_id));
    const gymInput = el.querySelector('#p-gym');
    const gymList = el.querySelector('#gym-list');
    let gymTimer = null;
    const fillGyms = () => gymSuggestions(gymInput.value.trim()).then((list) => {
      gymList.innerHTML = list.map((g) => `<option value="${esc(g)}"></option>`).join('');
    });
    gymInput.addEventListener('input', () => { clearTimeout(gymTimer); gymTimer = setTimeout(fillGyms, 250); });
    fillGyms();
    const errBox = el.querySelector('.form-error');
    const showErr = (k) => { errBox.textContent = t(k); errBox.hidden = false; };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.hidden = true;
      const fd = new FormData(form);
      const first = String(fd.get('first') || '').trim().replace(/\s+/g, ' ');
      const last = String(fd.get('last') || '').trim().replace(/\s+/g, ' ');
      const birth = String(fd.get('birth') || '');
      const heightCm = lengthFromUser(fd.get('height'), s.lengthUnit);
      const weightKg = weightFromUser(fd.get('weight'), s.weightUnit);
      if (!first || !last) return showErr('profile.errNames');
      if (!birth || !sex || !fd.get('height') || !fd.get('weight')) return showErr('profile.errRequired');
      const age = (Date.now() - new Date(birth).getTime()) / (365.25 * 864e5);
      if (!(age >= 13 && age <= 100)) return showErr('profile.errAge');
      if (!(heightCm >= 100 && heightCm <= 250)) return showErr('profile.errHeight');
      if (!(weightKg >= 30 && weightKg <= 300)) return showErr('profile.errWeight');
      const gym = String(fd.get('gym') || '').trim().replace(/\s+/g, ' ');
      if (gym && gym.length < 2) return showErr('profile.errGym');
      const buddy = !!fd.get('buddy');

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        const row = await saveProfile({
          first_name: first, last_name: last, name: `${first} ${last}`, birth_date: birth, sex,
          height_cm: Math.round(heightCm * 10) / 10,
          weight_kg: Math.round(weightKg * 10) / 10,
          gym: gym || null, buddy_share: buddy
        });
        refreshCard(row);
        const ap = getActivePlan();
        syncBuddy(ap ? ap.data : null, { force: true }).catch(() => {});
        toast(t('profile.saved'));
        location.hash = onboarding && !getActivePlan() ? '#triagem' : '#hoje';
      } catch (err) {
        showErr('auth.errGeneric');
        btn.disabled = false;
      }
    });
  }
};
