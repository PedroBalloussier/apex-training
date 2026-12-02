// Photo, avatar, first and last name, password — English
export default {
  app: { version: 'v0.18' },
  profile: {
    sex: 'Gender', other: 'Prefer not to say',
    firstName: 'First name', lastName: 'Last name', errNames: 'Fill in first and last name.',
    nudgeTitle: 'Complete your profile', nudgeText: 'Your last name is missing. It takes 10 seconds.'
  },
  photo: {
    add: 'Add photo', change: 'Change photo', remove: 'Remove photo', pickAvatar: 'Change avatar',
    hint: 'Optional. Without a photo you get an Apex avatar.', saved: 'Photo saved', removed: 'Photo removed',
    error: "Couldn't upload the photo. Try another image.",
    pickTitle: 'Choose your avatar', pickText: "Avatars follow your profile's gender.",
    option: 'Avatar {n}', avatarSaved: 'Avatar saved'
  },
  password: {
    change: 'Change password', changeHint: 'Asks for your current password first.', changeBtn: 'Change',
    current: 'Current password', new: 'New password', repeat: 'Repeat new password', save: 'Save password', saved: 'Password changed',
    rule: { len: 'At least 8 characters', upper: '1 uppercase letter', special: '1 special character (e.g. $ ! @ #)' },
    errRules: 'The password needs 8 characters, 1 uppercase letter and 1 special character.',
    errMatch: "The new passwords don't match.", errCurrent: 'The current password is incorrect.', errSame: 'The new password must be different.'
  },
  notif: { k: { profile_incomplete: 'Complete your profile: last name missing' } }
};
