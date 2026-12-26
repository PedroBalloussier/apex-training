// PDF das métricas do admin e saída da demonstração — português
export default {
  app: { version: 'v0.21' },
  metrics: { foot: 'Presença é um treino concluído no app. Academias de teste ficam fora dos totais e continuam no filtro.' },
  gdemo: { back: 'Voltar às métricas', backShort: 'Voltar', lock: 'Travar para apresentar', lockHint: 'Use antes de entregar o aparelho a alguém. Para sair, será pedida a senha.', locked: 'Travado: sair pede a senha' },
  xpdf: {
    title: 'Relatório de métricas', back: 'Voltar às métricas', text: 'Últimas {d} semanas, sem nomes de pessoas.', format: 'Formato', which: 'Academias', testTag: 'teste',
    content: 'Conteúdo', full: 'Completo', sum: 'Só o resumo', share: 'Versão para mostrar a terceiros', shareHint: 'Junta em "Outros" as academias com menos de {n} pessoas, para ninguém ser identificado.',
    errNone: 'Marque pelo menos uma academia.', errSmall: 'Ainda não há {n} pessoas nas academias marcadas. Com menos, os números poderiam identificar alguém.',
    loading: 'Academia {n} de {b}', nGyms: '{n} academias', none: 'Sem dados neste período: {l}.', compare: 'Comparação entre academias', left: '{n} contas ficaram de fora, por estarem em grupos com menos de {m} pessoas.',
    foot: 'Gerado em {d}. Presença é um treino concluído no app. Só números agregados.'
  }
};
