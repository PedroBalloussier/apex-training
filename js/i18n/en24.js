// Heat maps — English
export default {
  app: { version: 'v0.24' },
  admin: { act: { gym_tz: 'Changed gym time zone' } },
  heatmap: {
    work: 'Heat map: workouts', workHint: 'Start of each workout, by day and local gym time. Weekly average. Workouts logged afterwards are left out.',
    eq: 'Heat map: equipment', eqHint: 'Sets logged on each piece of equipment, by hour. Shows use by people who log in the app, not queues.',
    wait: 'Shows up with {b} workouts or more in the period. Now: {n}.', perWeek: 'per week', ofTotal: 'of the total', workUnit: 'workouts per week', eqUnit: 'sets per week',
    less: 'Less', more: 'More', day: 'Day for the equipment map', allDays: 'Every day', tap: 'Tap a square to see its number.',
    peak: 'The busiest time is {d} at {h}h, {n} per week on average.',
    zones: 'Gym time zones', zonesText: 'Sets the hours shown in the heat maps. "Others" uses Brasília time.', save: 'Save', saved: 'Time zone saved.',
    zone: { Sao_Paulo: 'Brazil: Brasília', Noronha: 'Brazil: Fernando de Noronha', Manaus: 'Brazil: Manaus', Rio_Branco: 'Brazil: Acre', Lisbon: 'Portugal: mainland and Madeira', Azores: 'Portugal: Azores' }
  },
  station: {
    bench: 'Bench press', rack: 'Squat rack', barbell: 'Free barbell', smith: 'Smith machine', hip: 'Hip thrust', dumbbell: 'Dumbbells', kettlebell: 'Kettlebell', cable: 'Cable machine', pulldown: 'Lat pulldown', row: 'Row',
    chest_press: 'Chest press machine', pec_deck: 'Pec deck', shoulder_press: 'Shoulder press machine', lateral_raise: 'Lateral raise machine', preacher: 'Preacher bench', pullup: 'Pull-up bar', assisted: 'Assisted pull-up', dips: 'Dip station',
    leg_press: 'Leg press', hack: 'Hack squat', leg_ext: 'Leg extension', leg_curl: 'Leg curl', glute: 'Glute machine', abductor: 'Abductor', calf: 'Calf raise', lumbar: 'Back extension bench', abs: 'Ab machine',
    treadmill: 'Treadmill', bike: 'Bike', rower: 'Rower', sled: 'Sled'
  }
};
