// Painel para mudar o nome de um plano (usado no ecrã Plano e em Meus planos).
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from '../utils/dom.js';
import { openSheet, toast } from './feedback.js';
import { renamePlan } from '../data/account.js';
import { planTitle } from '../data/labels.js';

export function openRenameSheet(row, onSaved) {
  const current = row.data.customName || '';
  openSheet({
    title: t('plans.renameTitle'),
    content: `
      <div class="field">
        <label for="plan-name">${esc(t('builder.name'))}</label>
        <input class="input" id="plan-name" data-pname maxlength="40" value="${esc(current)}" placeholder="${esc(planTitle({ ...row.data, customName: undefined }))}" autocomplete="off">
        <span class="setting-hint">${esc(t('plans.renameHint'))}</span>
      </div>
      <div class="sheet-actions">
        <button type="button" class="btn btn-ghost" data-dismiss>${esc(t('sheet.cancel'))}</button>
        <button type="button" class="btn btn-primary" data-ok>${icon('check')}${esc(t('plans.renameSave'))}</button>
      </div>`,
    onMount(sheet, close) {
      const inp = sheet.querySelector('[data-pname]');
      const save = async () => {
        const btn = sheet.querySelector('[data-ok]');
        btn.disabled = true;
        try {
          const next = await renamePlan(row, inp.value);
          close();
          toast(t('plans.renamed'), 'check');
          if (onSaved) onSaved(next);
        } catch (e) { btn.disabled = false; toast(t('auth.errGeneric'), 'info'); }
      };
      sheet.querySelector('[data-ok]').addEventListener('click', save);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
      setTimeout(() => { inp.focus(); inp.select(); }, 50);
    }
  });
}
