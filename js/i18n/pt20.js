// KPIs e PDF do personal — português
export default {
  app: { version: 'v0.20' },
  personal: { alert: { dropping: 'Ritmo caindo', lowAdherence: 'Adesão {p}%' } },
  coach: { shareWorkoutsHint: 'O personal vê seus treinos, séries e evolução, e pode baixar um relatório em PDF.', shareBodyHint: 'Peso e medidas corporais. O personal pode incluí-las no relatório em PDF.' },
  dev: {
    title: 'Desenvolvimento', back: 'Voltar', pdfBtn: 'Baixar PDF', classPdfBtn: 'PDF da turma', nWeeks: '{n} semanas', talk: 'O que conversar',
    before: 'antes: {v}', weeks: 'semanas', exercises: 'exercícios', studentsLow: 'alunos',
    kUp: 'Exercícios evoluindo', kUpHint: 'Exercícios com 3 ou mais sessões em que a força subiu 2,5% ou mais.', kTime: 'Duração média', kTimeSub: 'em {n} dias de treino',
    weekly: 'Dias de treino por semana', weeklyHint: 'De segunda a domingo. A última semana pode estar em andamento.',
    strength: 'Evolução de força', strengthHint: 'Média das primeiras e das últimas sessões. Com carga, é o 1RM estimado: o peso que faria em 1 repetição.',
    first: 'Início', last: 'Agora', state: 'Situação', st: { up: 'Evoluindo', steady: 'Estável', flat: 'Parado', down: 'Caindo' },
    noStrength: 'Aparece quando um exercício tem 3 ou mais sessões no período.',
    muscles: 'Séries por grupo muscular', musclesHint: 'Feitas em relação às previstas no plano atual. Aquecimento não conta.',
    skipped: 'Exercícios pulados', skippedHint: 'Estavam no treino do dia e ficaram sem nenhuma série.', noSkipped: 'Nenhum exercício pulado com frequência.',
    bodyHint: 'Primeira e última medição do período.', measure: 'Medida', noBody: 'Sem medidas neste período.',
    pDrop: 'O ritmo caiu de {a} para {b} treinos por semana. Pergunte o que mudou na rotina.',
    pLow: 'Fez {n} dos {b} treinos previstos. Vale rever dias ou duração.',
    pFlat: '{e}: sem evolução em {w} semanas. Considere mudar carga, repetições ou exercício.',
    pDown: '{e}: a força caiu no período. Verifique descanso, dor ou execução.',
    pSkip: '{e}: pulado em {n} de {b} treinos. Pergunte se há dor, falta de aparelho ou de tempo.',
    pGap: '{m}: {n} de {b} séries previstas. O grupo está ficando para trás.',
    pGood: 'Constância alta: {n} de {b} treinos. Reconheça.', pBetter: 'A adesão subiu de {a} para {b}. Reconheça.', pUp: '{e}: força {p}% maior no período.',
    kDrop: 'Ritmo caindo', kDropHint: 'Nas últimas 2 semanas, treinaram 60% ou menos do ritmo das 4 anteriores.',
    kGrow: 'Alunos evoluindo', kGrowHint: 'Força maior em pelo menos metade dos exercícios, comparando 4 semanas com as 4 anteriores.',
    kCycle: 'Ciclos no fim', kCycleSub: 'terminam em até 7 dias', kReply: 'Seu tempo de resposta', replySub: 'mediana de 90 dias', replyHint: 'Da mensagem do aluno até a sua resposta.', waiting: '{n} sem resposta',
    adhHint: 'Últimas 4 semanas, ou desde o início do plano.', sharing: '{n} compartilham treinos',
    min: '{n} min', hours: '{n} h', days: '{n} dias',
    withBody: 'Incluir medidas', pdfTitle: 'Relatório de desenvolvimento', planSince: 'desde {d}', currentPlan: 'Plano atual', notes: 'Anotações',
    pdfFoot: 'Gerado em {d} por {n}. Contém dados pessoais do aluno: guarde com cuidado.',
    classTitle: 'Resumo da turma', classSub: 'Últimas 4 semanas, até {d}', classList: 'Alunos, por ordem de atenção', lastWorkout: 'Último treino', attention: 'Atenção',
    hiddenN: '{n} sem compartilhar treinos: fora das médias.'
  }
};
