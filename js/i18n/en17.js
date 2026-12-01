// Public #ID — English
export default {
  app: { version: 'v0.17' },
  profile: { yourId: 'Your #ID', idHint: 'Created with your account. Use it so friends and your trainer can find you.' },
  friends: {
    subtitle: 'Add friends by #ID or with your link. They only see your name, #ID and gym.',
    addPh: '403647', youAre: 'Your #ID', copyId: 'Copy', idCopied: '#ID copied',
    errNotFound: "We couldn't find that #ID.", errFormat: 'The #ID has 6 digits.'
  },
  personal: {
    inviteByIdText: "Invite by the student's #ID or share your link. The student accepts and chooses what to share.",
    inviteBtn: 'Invite', yourIdOrCode: 'Your #ID and code',
    inviteRes: { sent: 'Invite sent to the student', pending: 'An invite is already waiting for an answer', already: 'Already your student' },
    errStudentHasCoach: 'This person already has a trainer.'
  },
  coach: { codePh: '#ID or code', noCoachText: "Enter your trainer's #ID, the code they sent or open the invite link." },
  admin: {
    searchPh: 'Name, email or #ID', deletedIds: 'IDs of deleted accounts',
    deletedIdsHint: 'They stay reserved and will never be used by another account.', deletedOn: 'Deleted on {d}'
  },
  notif: { k: { coach_invite: '{n} invited you to be their student' } }
};
