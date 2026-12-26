// Admin metrics PDF and leaving the demo — English
export default {
  app: { version: 'v0.21' },
  metrics: { foot: 'Attendance is a workout finished in the app. Test gyms are left out of totals and stay in the filter.' },
  gdemo: { back: 'Back to metrics', backShort: 'Back', lock: 'Lock to present', lockHint: 'Use it before handing the device to someone. Leaving will ask for the password.', locked: 'Locked: leaving asks for the password' },
  xpdf: {
    title: 'Metrics report', back: 'Back to metrics', text: 'Last {d} weeks, without people’s names.', format: 'Format', which: 'Gyms', testTag: 'test',
    content: 'Content', full: 'Full', sum: 'Summary only', share: 'Version to share with others', shareHint: 'Puts gyms with fewer than {n} people under "Other", so nobody can be identified.',
    errNone: 'Select at least one gym.', errSmall: 'The selected gyms don’t have {n} people yet. With fewer, the numbers could identify someone.',
    loading: 'Gym {n} of {b}', nGyms: '{n} gyms', none: 'No data in this period: {l}.', compare: 'Gym comparison', left: '{n} accounts were left out, as they are in groups of fewer than {m} people.',
    foot: 'Generated on {d}. Attendance is a workout finished in the app. Aggregated numbers only.'
  }
};
