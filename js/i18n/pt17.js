// #ID público — português
export default {
  app: { version: 'v0.17' },
  profile: { yourId: 'Seu #ID', idHint: 'Criado com a sua conta. Use para ser encontrado por amigos e pelo personal.' },
  friends: {
    subtitle: 'Adicione amigos pelo #ID ou pelo seu link. Eles veem só seu nome, #ID e academia.',
    addPh: '403647', youAre: 'Seu #ID', copyId: 'Copiar', idCopied: '#ID copiado',
    errNotFound: 'Não encontramos esse #ID.', errFormat: 'O #ID tem 6 números.'
  },
  personal: {
    inviteByIdText: 'Convide pelo #ID do aluno ou compartilhe o seu link. O aluno aceita e escolhe o que compartilhar.',
    inviteBtn: 'Convidar', yourIdOrCode: 'Seu #ID e código',
    inviteRes: { sent: 'Convite enviado ao aluno', pending: 'Já existe um convite esperando resposta', already: 'Já é seu aluno' },
    errStudentHasCoach: 'Esta pessoa já tem um personal.'
  },
  coach: { codePh: '#ID ou código', noCoachText: 'Digite o #ID do seu personal, o código que ele enviou ou abra o link do convite.' },
  admin: {
    searchPh: 'Nome, e-mail ou #ID', deletedIds: 'IDs de contas excluídas',
    deletedIdsHint: 'Continuam reservados e nunca serão usados por outra conta.', deletedOn: 'Excluída em {d}'
  },
  notif: { k: { coach_invite: '{n} convidou você para ser aluno(a)' } }
};
