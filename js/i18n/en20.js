// Trainer KPIs and PDF — English
export default {
  app: { version: 'v0.20' },
  personal: { alert: { dropping: 'Slowing down', lowAdherence: 'Adherence {p}%' } },
  coach: { shareWorkoutsHint: 'Your trainer sees your workouts, sets and progress, and can download a PDF report.', shareBodyHint: 'Weight and body measurements. Your trainer can include them in the PDF report.' },
  dev: {
    title: 'Development', back: 'Back', pdfBtn: 'Download PDF', classPdfBtn: 'Class PDF', nWeeks: '{n} weeks', talk: 'What to talk about',
    before: 'before: {v}', weeks: 'weeks', exercises: 'exercises', studentsLow: 'students',
    kUp: 'Exercises improving', kUpHint: 'Exercises with 3 or more sessions where strength rose 2.5% or more.', kTime: 'Average duration', kTimeSub: 'over {n} training days',
    weekly: 'Training days per week', weeklyHint: 'Monday to Sunday. The last week may be in progress.',
    strength: 'Strength progress', strengthHint: 'Average of the first and latest sessions. With load, it is the estimated 1RM: the weight for 1 rep.',
    first: 'Start', last: 'Now', state: 'Status', st: { up: 'Improving', steady: 'Steady', flat: 'Stalled', down: 'Dropping' },
    noStrength: 'Shows up when an exercise has 3 or more sessions in the period.',
    muscles: 'Sets per muscle group', musclesHint: 'Done against planned in the current plan. Warm-ups not counted.',
    skipped: 'Skipped exercises', skippedHint: 'They were in the day’s workout and got no sets.', noSkipped: 'No exercise skipped often.',
    bodyHint: 'First and last measurement in the period.', measure: 'Measurement', noBody: 'No measurements in this period.',
    pDrop: 'Pace fell from {a} to {b} workouts a week. Ask what changed in the routine.',
    pLow: 'Did {n} of {b} planned workouts. Consider different days or duration.',
    pFlat: '{e}: no progress in {w} weeks. Consider changing load, reps or exercise.',
    pDown: '{e}: strength dropped in the period. Check rest, pain or technique.',
    pSkip: '{e}: skipped in {n} of {b} workouts. Ask about pain, equipment or time.',
    pGap: '{m}: {n} of {b} planned sets. This group is falling behind.',
    pGood: 'High consistency: {n} of {b} workouts. Give credit.', pBetter: 'Adherence rose from {a} to {b}. Give credit.', pUp: '{e}: strength {p}% higher in the period.',
    kDrop: 'Slowing down', kDropHint: 'In the last 2 weeks, trained at 60% or less of the previous 4 weeks’ pace.',
    kGrow: 'Students improving', kGrowHint: 'Stronger in at least half of the exercises, comparing 4 weeks with the previous 4.',
    kCycle: 'Cycles ending', kCycleSub: 'end within 7 days', kReply: 'Your reply time', replySub: '90-day median', replyHint: 'From the student’s message to your reply.', waiting: '{n} unanswered',
    adhHint: 'Last 4 weeks, or since the plan started.', sharing: '{n} share workouts',
    min: '{n} min', hours: '{n} h', days: '{n} days',
    withBody: 'Include measurements', pdfTitle: 'Development report', planSince: 'since {d}', currentPlan: 'Current plan', notes: 'Notes',
    pdfFoot: 'Generated on {d} by {n}. Contains the student’s personal data: keep it safe.',
    classTitle: 'Class summary', classSub: 'Last 4 weeks, up to {d}', classList: 'Students, by attention needed', lastWorkout: 'Last workout', attention: 'Attention',
    hiddenN: '{n} not sharing workouts: left out of averages.'
  }
};
