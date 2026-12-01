// Amigos, sino de notificações e Gym Buddy — português
export default {
  app: { version: 'v0.14' },
  nav: { friends: 'Amigos', buddy: 'Gym Buddy' },
  profile: {
    social: 'Amigos e Gym Buddy', username: 'Seu @usuário',
    usernameHint: '3 a 20 caracteres: letras minúsculas, números, ponto ou _. É assim que os amigos encontram você.',
    gym: 'Academia', gymPh: 'Ex.: Smart Fit Ericeira', gymHint: 'Use o mesmo nome dos amigos para aparecerem juntos.',
    errGym: 'Nome da academia muito curto.'
  },
  friends: {
    someone: 'Alguém', eyebrow: 'Social', title: 'Amigos',
    subtitle: 'Adicione amigos pelo @usuário ou pelo seu link. Eles veem só seu nome, @usuário e academia.',
    pickTitle: 'Escolha seu @usuário', pickText: 'Sem ele, ninguém consegue encontrar você.',
    pickPh: 'seu.nome', pickSave: 'Salvar', pickSaved: '@usuário salvo',
    addTitle: 'Adicionar amigo', addPh: 'usuário do amigo', addBtn: 'Enviar pedido',
    youAre: 'Você é', shareLink: 'Compartilhar meu link',
    shareText: 'Bora treinar junto? Me adiciona no Apex: {url}',
    demoLink: 'No modo demonstração o link não funciona.',
    incoming: 'Pedidos recebidos', list: 'Seus amigos', outgoing: 'Pedidos enviados', blocked: 'Bloqueados',
    empty: 'Nenhum amigo ainda. Envie um pedido ou compartilhe seu link.',
    accept: 'Aceitar', decline: 'Recusar', options: 'Opções', sent: 'Enviado',
    unblock: 'Desbloquear', remove: 'Desfazer amizade', block: 'Bloquear',
    blockHint: 'Quem é bloqueado não consegue encontrar você nem enviar pedidos.',
    accepted: 'Pedido aceito', cancelled: 'Pedido cancelado', unblocked: 'Desbloqueado',
    removed: 'Amizade desfeita', blockedToast: 'Pessoa bloqueada',
    errNotFound: 'Não encontramos esse @usuário.',
    errFormat: 'Use 3 a 20 caracteres: letras minúsculas, números, ponto ou _.',
    errTaken: 'Esse @usuário já está em uso.', errSelf: 'Esse é você.',
    res: { sent: 'Pedido enviado', accepted: 'Vocês agora são amigos', already: 'Vocês já são amigos', pending: 'Pedido já enviado' },
    ownLink: 'Este é o seu próprio link.', linkInvalid: 'Link de amizade inválido ou expirado.',
    linkText: 'quer treinar com você no Apex.', linkSend: 'Enviar pedido de amizade'
  },
  buddy: {
    eyebrow: 'Social', title: 'Gym Buddy', open: 'Abrir Gym Buddy',
    subtitle: 'Veja quem dos seus amigos vai treinar em cada dia e o que vai treinar. Combinem e vão juntos.',
    today: 'Hoje', tomorrow: 'Amanhã',
    shareLabel: 'Mostrar meus treinos para amigos',
    shareHint: 'Todos os seus amigos veem o dia, a academia e os grupos musculares. Nunca horário, exercícios ou cargas.',
    gym: 'Sua academia', noGym: 'Não definida', editGym: 'Alterar', setGym: 'Definir',
    offHint: 'Seus treinos estão escondidos. Você ainda vê os amigos que compartilham os deles.',
    noFriends: 'Nenhum amigo ainda', noFriendsText: 'Adicione amigos para ver quando eles vão treinar.',
    addFriends: 'Adicionar amigos',
    youTrain: 'Você: {g}', youRest: 'Você: descanso', nobody: 'Nenhum amigo treina neste dia.',
    training: 'Treino', sameGym: 'mesma academia',
    invite: 'Bora junto', sent: 'Convite enviado', accept: 'Bora', decline: 'Hoje não',
    combined: 'Treino combinado', declinedByThem: 'Não vai dar',
    toastSent: 'Convite enviado', toastCombined: 'Treino combinado',
    todayTitle: 'Quem vai hoje', week: 'Semana', more: '+{n} amigos hoje',
    shareOn: 'Seus amigos agora veem seus treinos', shareOff: 'Seus treinos estão escondidos',
    errNotFriends: 'Vocês precisam ser amigos.'
  },
  notif: {
    title: 'Notificações', empty: 'Nada por aqui ainda.',
    now: 'agora', min: '{n} min', hour: '{n} h', day: '{n} d',
    done: 'Feito', declined: 'Recusado',
    k: {
      generic: 'Nova notificação',
      friend_request: '{n} quer ser seu amigo',
      friend_accepted: '{n} aceitou seu pedido de amizade',
      buddy_invite: '{n} chamou você para treinar junto ({d})',
      buddy_accepted: '{n} topou treinar junto ({d})'
    }
  }
};
