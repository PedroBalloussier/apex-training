// Insights, PDF completo e PDF da demonstração — português
export default {
  app: { version: 'v0.22' },
  ins: {
    title: 'O que os números mostram', small: 'Base pequena ({n} no total). Trate como sinais, não como conclusões.',
    start: '{p} contas novas têm plano, mas só {n} treinaram nos primeiros 7 dias. O começo é o ponto a melhorar.',
    startNone: '{p} contas novas têm plano, mas nenhuma treinou nos primeiros 7 dias. O começo é o ponto a melhorar.',
    atRisk: 'Sinais de abandono em {n} de {b} contas. Principal motivo: {w}.',
    riskWhy: { newbie: 'contas novas com menos de 4 treinos no mês', absent: '14 dias ou mais sem treinar', drop: 'ritmo bem menor do que antes' },
    up: 'As presenças subiram {p}% nas últimas 4 semanas completas ({a} para {b}).', down: 'As presenças caíram {p}% nas últimas 4 semanas completas ({a} para {b}).',
    adhLow: 'Só {p} dos treinos previstos foram feitos ({n} de {b}). Os planos podem estar pedindo dias demais.', adhHigh: 'Adesão alta: {p} dos treinos previstos foram feitos ({n} de {b}).',
    coached: 'Adesão com personal: {a}. Sem personal: {b}.', goal: '{g} cresce entre os novos: {a}, contra {b} dos antigos.',
    swap: '{e} é o exercício mais trocado ({n} vezes). Vale rever onde ele entra nos planos.', day: 'O dia mais cheio é {d}, com {p} das presenças.',
    riskTitle: 'Sinais de abandono', riskHint: 'Pela frequência. Quem parou há mais de 45 dias não entra.', risk: { newbie: 'Novos com menos de 4 treinos no mês', absent: '14 dias ou mais sem treinar', drop: 'Ritmo bem menor que antes' }, noRisk: 'Ninguém com sinais de abandono.', noTrain: 'Aparece quando houver treinos suficientes.',
    trendTitle: 'Objetivos: novos e antigos', trendHint: 'Contas com menos de 90 dias, comparadas com as anteriores.', noOld: 'Aparece quando houver contas com 90 dias ou mais.', noNew: 'Nenhuma conta nova com plano nos últimos 90 dias.',
    coachTitle: 'Com e sem personal', coachHint: 'Os nomes dos personais aparecem só no uso interno.', coachHintShare: 'Adesão ao plano nos dois grupos.', noCoach: 'Aparece quando houver alunos ligados a um personal.', group: 'Grupo', with: 'Com personal', without: 'Sem personal',
    pending: 'Ainda sem dados',
    csvDone: 'Treinos feitos (até o previsto)', csvPlanned: 'Treinos previstos', csvNew: 'Contas novas', csvOpened: 'Abriram o app (com registro de uso)', csvStarts: 'Treinos iniciados (com registro de uso)',
    demoPdf: 'Exportar PDF', errUnit: 'Marque pelo menos uma unidade.', fictional: 'números e nomes fictícios', demoFile: 'Demonstração'
  }
};
