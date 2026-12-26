// Direct and indirect sets — English
export default {
  app: { version: 'v0.23' },
  builder: { weeklyHint: 'Each set counts as 1 for the main muscle and 0.5 for the others the exercise works.' },
  edit: {
    lowItem: '{m} ({n}: {d} direct + {i} from other exercises)', lowItemDirect: '{m} ({n})',
    warn: { lowVolume: 'Fewer than 10 sets per week for {m}. For hypertrophy, ACSM (2026) suggests about 10 per group.' }
  },
  dev: { musclesHint: 'Done against planned in the current plan. Counts 1 for the main muscle and 0.5 for the others. Warm-ups not counted.' }
};
