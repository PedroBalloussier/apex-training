// Aparelho usado em cada exercício, para o mapa de calor. null = não ocupa aparelho (peso do corpo, elástico).
const LIST = {
  bench: 'bb_bench_press bb_incline_press bb_decline_press close_grip_bench',
  rack: 'bb_back_squat bb_front_squat bb_ohp good_morning inverted_row',
  barbell: 'bb_row t_bar_row pendlay_row bb_shrug landmine_press upright_row bb_curl french_press_bb wrist_curl bb_lunge bb_rdl bb_deadlift ez_curl skull_crusher reverse_curl',
  smith: 'smith_bench_press smith_incline_press smith_shoulder_press smith_squat smith_lunge smith_calf_raise',
  hip: 'bb_hip_thrust smith_hip_thrust machine_hip_thrust',
  dumbbell: 'db_bench_press db_incline_press db_decline_press db_fly incline_db_fly pullover_db db_row chest_supported_row db_shrug db_shoulder_press arnold_press front_raise_db lateral_raise_db rear_delt_fly_db db_curl incline_db_curl concentration_curl hammer_curl db_kickback db_overhead_ext db_wrist_curl reverse_wrist_curl farmer_walk goblet_squat bulgarian_split_squat walking_lunge step_up db_rdl single_leg_rdl db_calf_raise db_seated_calf db_thruster',
  kettlebell: 'kb_goblet_squat kb_swing kb_clean_press',
  cable: 'cable_crossover low_cable_fly high_cable_fly straight_arm_pulldown front_raise_cable lateral_raise_cable face_pull cable_curl bayesian_curl cable_rope_hammer rope_pushdown bar_pushdown cable_overhead_ext cable_pull_through cable_kickback cable_abduction cable_crunch pallof_press cable_woodchop',
  pulldown: 'lat_pulldown close_grip_pulldown machine_pulldown',
  row: 'seated_cable_row machine_row',
  chest_press: 'machine_chest_press machine_incline_press',
  pec_deck: 'pec_deck reverse_pec_deck',
  shoulder_press: 'machine_shoulder_press',
  lateral_raise: 'lateral_raise_machine',
  preacher: 'machine_preacher_curl preacher_curl spider_curl',
  pullup: 'pull_up chin_up dead_hang hanging_leg_raise',
  assisted: 'assisted_pull_up',
  dips: 'chest_dip triceps_dip machine_dip captains_chair',
  leg_press: 'leg_press leg_press_calf',
  hack: 'hack_squat',
  leg_ext: 'leg_extension',
  leg_curl: 'lying_leg_curl seated_leg_curl',
  glute: 'glute_kickback_machine',
  abductor: 'hip_abduction_machine',
  calf: 'standing_calf_raise seated_calf_raise',
  lumbar: 'back_extension',
  abs: 'machine_crunch',
  treadmill: 'treadmill_run',
  bike: 'assault_bike',
  rower: 'rowing_machine',
  sled: 'sled_push'
};
const MAP = new Map(Object.entries(LIST).flatMap(([k, ids]) => ids.split(' ').map((id) => [id, k])));
export const STATIONS = Object.keys(LIST);
export const stationOf = (exerciseId) => MAP.get(exerciseId) || null;
