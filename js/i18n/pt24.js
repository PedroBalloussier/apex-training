// Mapas de calor — português
export default {
  app: { version: 'v0.24' },
  admin: { act: { gym_tz: 'Mudou o fuso da academia' } },
  heatmap: {
    work: 'Mapa de calor: treinos', workHint: 'Início de cada treino, por dia e hora da academia. Média por semana. Treinos lançados depois ficam de fora.',
    eq: 'Mapa de calor: aparelhos', eqHint: 'Séries registradas em cada aparelho, por hora. Mostra o uso de quem registra no app, não a fila.',
    wait: 'Aparece com {b} treinos ou mais no período. Agora: {n}.', perWeek: 'por semana', ofTotal: 'do total', workUnit: 'treinos por semana', eqUnit: 'séries por semana',
    less: 'Menos', more: 'Mais', day: 'Dia do mapa de aparelhos', allDays: 'Todos os dias', tap: 'Toque num quadrado para ver o número.',
    peak: 'O horário mais cheio é {d} às {h}h, em média {n} por semana.',
    zones: 'Fuso das academias', zonesText: 'Define a hora mostrada nos mapas de calor. Quem está em "Outros" usa o horário de Brasília.', save: 'Salvar', saved: 'Fuso salvo.',
    zone: { Sao_Paulo: 'Brasil: Brasília', Noronha: 'Brasil: Fernando de Noronha', Manaus: 'Brasil: Manaus', Rio_Branco: 'Brasil: Acre', Lisbon: 'Portugal: continente e Madeira', Azores: 'Portugal: Açores' }
  },
  station: {
    bench: 'Banco de supino', rack: 'Gaiola', barbell: 'Barra livre', smith: 'Smith', hip: 'Elevação pélvica', dumbbell: 'Halteres', kettlebell: 'Kettlebell', cable: 'Polia', pulldown: 'Puxada alta', row: 'Remada',
    chest_press: 'Supino máquina', pec_deck: 'Peck deck', shoulder_press: 'Ombros máquina', lateral_raise: 'Elevação lateral máquina', preacher: 'Banco Scott', pullup: 'Barra fixa', assisted: 'Barra assistida', dips: 'Paralelas',
    leg_press: 'Leg press', hack: 'Hack', leg_ext: 'Extensora', leg_curl: 'Flexora', glute: 'Glúteo máquina', abductor: 'Abdutora', calf: 'Panturrilha', lumbar: 'Banco lombar', abs: 'Abdominal máquina',
    treadmill: 'Esteira', bike: 'Bike', rower: 'Remo', sled: 'Trenó'
  }
};
