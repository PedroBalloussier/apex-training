// Foto, avatar, nome e sobrenome, senha — português
export default {
  app: { version: 'v0.18' },
  profile: {
    sex: 'Gênero', other: 'Prefiro não informar',
    firstName: 'Nome', lastName: 'Sobrenome', errNames: 'Preencha nome e sobrenome.',
    nudgeTitle: 'Complete seu perfil', nudgeText: 'Falta o sobrenome. Leva 10 segundos.'
  },
  photo: {
    add: 'Adicionar foto', change: 'Trocar foto', remove: 'Remover foto', pickAvatar: 'Trocar avatar',
    hint: 'Opcional. Sem foto, você usa um avatar Apex.', saved: 'Foto salva', removed: 'Foto removida',
    error: 'Não foi possível enviar a foto. Tente outra imagem.',
    pickTitle: 'Escolha seu avatar', pickText: 'Os avatares acompanham o gênero do seu perfil.',
    option: 'Avatar {n}', avatarSaved: 'Avatar salvo'
  },
  password: {
    change: 'Alterar senha', changeHint: 'Pede a senha atual antes de trocar.', changeBtn: 'Alterar',
    current: 'Senha atual', new: 'Nova senha', repeat: 'Repita a nova senha', save: 'Salvar senha', saved: 'Senha alterada',
    rule: { len: 'Pelo menos 8 caracteres', upper: '1 letra maiúscula', special: '1 caractere especial (ex.: $ ! @ #)' },
    errRules: 'A senha precisa ter 8 caracteres, 1 letra maiúscula e 1 caractere especial.',
    errMatch: 'As novas senhas não são iguais.', errCurrent: 'A senha atual está incorreta.', errSame: 'A nova senha precisa ser diferente da atual.'
  },
  notif: { k: { profile_incomplete: 'Complete seu perfil: falta o sobrenome' } }
};
