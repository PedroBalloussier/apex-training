// Friends, notification bell and Gym Buddy — English
export default {
  app: { version: 'v0.14' },
  nav: { friends: 'Friends', buddy: 'Gym Buddy' },
  profile: {
    social: 'Friends and Gym Buddy', username: 'Your @username',
    usernameHint: '3 to 20 characters: lowercase letters, numbers, dot or _. This is how friends find you.',
    gym: 'Gym', gymPh: 'E.g. Smart Fit Ericeira', gymHint: 'Use the same name as your friends so you show up together.',
    errGym: 'Gym name too short.'
  },
  friends: {
    someone: 'Someone', eyebrow: 'Social', title: 'Friends',
    subtitle: 'Add friends by @username or with your link. They only see your name, @username and gym.',
    pickTitle: 'Choose your @username', pickText: 'Without it, nobody can find you.',
    pickPh: 'your.name', pickSave: 'Save', pickSaved: '@username saved',
    addTitle: 'Add a friend', addPh: "friend's username", addBtn: 'Send request',
    youAre: 'You are', shareLink: 'Share my link',
    shareText: "Let's train together? Add me on Apex: {url}",
    demoLink: "The link doesn't work in demo mode.",
    incoming: 'Requests received', list: 'Your friends', outgoing: 'Requests sent', blocked: 'Blocked',
    empty: 'No friends yet. Send a request or share your link.',
    accept: 'Accept', decline: 'Decline', options: 'Options', sent: 'Sent',
    unblock: 'Unblock', remove: 'Remove friend', block: 'Block',
    blockHint: "Blocked people can't find you or send requests.",
    accepted: 'Request accepted', cancelled: 'Request cancelled', unblocked: 'Unblocked',
    removed: 'Friend removed', blockedToast: 'Person blocked',
    errNotFound: "We couldn't find that @username.",
    errFormat: 'Use 3 to 20 characters: lowercase letters, numbers, dot or _.',
    errTaken: 'That @username is taken.', errSelf: "That's you.",
    res: { sent: 'Request sent', accepted: "You're now friends", already: "You're already friends", pending: 'Request already sent' },
    ownLink: 'This is your own link.', linkInvalid: 'Invalid or expired friend link.',
    linkText: 'wants to train with you on Apex.', linkSend: 'Send friend request'
  },
  buddy: {
    eyebrow: 'Social', title: 'Gym Buddy', open: 'Open Gym Buddy',
    subtitle: 'See which friends train on each day and what they will train. Team up and go together.',
    today: 'Today', tomorrow: 'Tomorrow',
    shareLabel: 'Show my workouts to friends',
    shareHint: 'All your friends see the day, gym and muscle groups. Never time, exercises or loads.',
    gym: 'Your gym', noGym: 'Not set', editGym: 'Change', setGym: 'Set',
    offHint: "Your workouts are hidden. You still see friends who share theirs.",
    noFriends: 'No friends yet', noFriendsText: 'Add friends to see when they train.',
    addFriends: 'Add friends',
    youTrain: 'You: {g}', youRest: 'You: rest', nobody: 'No friends train on this day.',
    training: 'Workout', sameGym: 'same gym',
    invite: "Let's go together", sent: 'Invite sent', accept: "I'm in", decline: 'Not today',
    combined: 'Workout together', declinedByThem: "Can't make it",
    toastSent: 'Invite sent', toastCombined: 'Workout together set',
    todayTitle: "Who's going today", week: 'Week', more: '+{n} friends today',
    shareOn: 'Friends now see your workouts', shareOff: 'Your workouts are hidden',
    errNotFriends: 'You need to be friends.'
  },
  notif: {
    title: 'Notifications', empty: 'Nothing here yet.',
    now: 'now', min: '{n} min', hour: '{n} h', day: '{n} d',
    done: 'Done', declined: 'Declined',
    k: {
      generic: 'New notification',
      friend_request: '{n} wants to be your friend',
      friend_accepted: '{n} accepted your friend request',
      buddy_invite: '{n} invited you to train together ({d})',
      buddy_accepted: '{n} is in to train together ({d})'
    }
  }
};
