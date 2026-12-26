// Séries diretas e indiretas — português
export default {
  app: { version: 'v0.23' },
  builder: { weeklyHint: 'Cada série vale 1 para o músculo principal e 0,5 para os outros que o exercício trabalha.' },
  edit: {
    lowItem: '{m} ({n}: {d} diretas + {i} de outros exercícios)', lowItemDirect: '{m} ({n})',
    warn: { lowVolume: 'Menos de 10 séries por semana em {m}. Para hipertrofia, o ACSM (2026) sugere cerca de 10 por grupo.' }
  },
  dev: { musclesHint: 'Feitas em relação às previstas no plano atual. Vale 1 para o músculo principal e 0,5 para os outros. Aquecimento não conta.' }
};
