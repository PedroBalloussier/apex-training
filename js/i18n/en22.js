// Insights, full PDF and demo PDF — English
export default {
  app: { version: 'v0.22' },
  ins: {
    title: 'What the numbers show', small: 'Small base ({n} in total). Treat these as signs, not conclusions.',
    start: '{p} new accounts have a plan, but only {n} trained in the first 7 days. The start is what to improve.',
    startNone: '{p} new accounts have a plan, but none trained in the first 7 days. The start is what to improve.',
    atRisk: 'Signs of leaving in {n} of {b} accounts. Main reason: {w}.',
    riskWhy: { newbie: 'new accounts with fewer than 4 workouts this month', absent: '14 days or more without training', drop: 'much slower pace than before' },
    up: 'Attendance rose {p}% in the last 4 full weeks ({a} to {b}).', down: 'Attendance fell {p}% in the last 4 full weeks ({a} to {b}).',
    adhLow: 'Only {p} of planned workouts were done ({n} of {b}). Plans may be asking for too many days.', adhHigh: 'High adherence: {p} of planned workouts were done ({n} of {b}).',
    coached: 'Adherence with a trainer: {a}. Without a trainer: {b}.', goal: '{g} is growing among new accounts: {a}, against {b} of older ones.',
    swap: '{e} is the most swapped exercise ({n} times). Review where plans use it.', day: 'The busiest day is {d}, with {p} of attendance.',
    riskTitle: 'Signs of leaving', riskHint: 'Based on attendance. People who stopped over 45 days ago are not included.', risk: { newbie: 'New, fewer than 4 workouts this month', absent: '14 days or more without training', drop: 'Much slower pace than before' }, noRisk: 'Nobody shows signs of leaving.', noTrain: 'Shows up once there are enough workouts.',
    trendTitle: 'Goals: new and older accounts', trendHint: 'Accounts under 90 days old, compared with earlier ones.', noOld: 'Shows up once there are accounts 90 days old or more.', noNew: 'No new accounts with a plan in the last 90 days.',
    coachTitle: 'With and without a trainer', coachHint: 'Trainer names appear in internal use only.', coachHintShare: 'Plan adherence in both groups.', noCoach: 'Shows up once students are linked to a trainer.', group: 'Group', with: 'With a trainer', without: 'Without a trainer',
    pending: 'No data yet',
    csvDone: 'Workouts done (up to planned)', csvPlanned: 'Planned workouts', csvNew: 'New accounts', csvOpened: 'Opened the app (with usage records)', csvStarts: 'Workouts started (with usage records)',
    demoPdf: 'Export PDF', errUnit: 'Select at least one location.', fictional: 'fictional numbers and names', demoFile: 'Demo'
  }
};
