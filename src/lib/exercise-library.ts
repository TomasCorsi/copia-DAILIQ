// Static, in-memory exercise catalog. No DB roundtrip.
// Add new entries here; IDs must remain stable so saved routines keep their link.

export type LibraryMuscle =
  | "pecho"
  | "espalda"
  | "hombros"
  | "biceps"
  | "triceps"
  | "antebrazos"
  | "cuadriceps"
  | "isquios"
  | "gluteos"
  | "pantorrillas"
  | "abs"
  | "core"
  | "cardio"
  | "full_body";

export type LibraryEquipment =
  | "barra"
  | "mancuernas"
  | "maquina"
  | "polea"
  | "peso_corporal"
  | "bandas"
  | "kettlebell"
  | "smith"
  | "otro";

export type LibraryExercise = {
  id: string;
  name: string;
  muscle: LibraryMuscle;
  equipment: LibraryEquipment;
};

export const MUSCLE_LABEL: Record<LibraryMuscle, string> = {
  pecho: "Pecho",
  espalda: "Espalda",
  hombros: "Hombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  antebrazos: "Antebrazos",
  cuadriceps: "Cuádriceps",
  isquios: "Isquiotibiales",
  gluteos: "Glúteos",
  pantorrillas: "Gemelos",
  abs: "Abdomen",
  core: "Core",
  cardio: "Cardio",
  full_body: "Cuerpo completo",
};

export const EQUIPMENT_LABEL: Record<LibraryEquipment, string> = {
  barra: "Barra",
  mancuernas: "Mancuernas",
  maquina: "Máquina",
  polea: "Polea",
  peso_corporal: "Peso corporal",
  bandas: "Bandas",
  kettlebell: "Kettlebell",
  smith: "Smith",
  otro: "Otro",
};

export const MUSCLE_VALUES = Object.keys(MUSCLE_LABEL) as LibraryMuscle[];
export const EQUIPMENT_VALUES = Object.keys(EQUIPMENT_LABEL) as LibraryEquipment[];

const e = (id: string, name: string, muscle: LibraryMuscle, equipment: LibraryEquipment): LibraryExercise =>
  ({ id, name, muscle, equipment });

export const EXERCISE_LIBRARY: LibraryExercise[] = [
  // ============ PECHO ============
  e("press-banca-barra", "Press de banca con barra", "pecho", "barra"),
  e("press-banca-inclinado-barra", "Press inclinado con barra", "pecho", "barra"),
  e("press-banca-declinado-barra", "Press declinado con barra", "pecho", "barra"),
  e("press-banca-mancuernas", "Press de banca con mancuernas", "pecho", "mancuernas"),
  e("press-inclinado-mancuernas", "Press inclinado con mancuernas", "pecho", "mancuernas"),
  e("press-declinado-mancuernas", "Press declinado con mancuernas", "pecho", "mancuernas"),
  e("aperturas-mancuernas", "Aperturas con mancuernas", "pecho", "mancuernas"),
  e("aperturas-inclinadas-mancuernas", "Aperturas inclinadas con mancuernas", "pecho", "mancuernas"),
  e("cruce-poleas-alto", "Cruce de poleas (alto)", "pecho", "polea"),
  e("cruce-poleas-medio", "Cruce de poleas (medio)", "pecho", "polea"),
  e("cruce-poleas-bajo", "Cruce de poleas (bajo)", "pecho", "polea"),
  e("pec-deck", "Contractor de pecho (pec deck)", "pecho", "maquina"),
  e("press-maquina", "Press de pecho en máquina", "pecho", "maquina"),
  e("press-inclinado-maquina", "Press inclinado en máquina", "pecho", "maquina"),
  e("press-smith", "Press de banca en Smith", "pecho", "smith"),
  e("press-inclinado-smith", "Press inclinado en Smith", "pecho", "smith"),
  e("flexiones", "Flexiones (push-ups)", "pecho", "peso_corporal"),
  e("flexiones-inclinadas", "Flexiones inclinadas", "pecho", "peso_corporal"),
  e("flexiones-declinadas", "Flexiones declinadas", "pecho", "peso_corporal"),
  e("flexiones-diamante", "Flexiones diamante", "pecho", "peso_corporal"),
  e("flexiones-archer", "Flexiones archer", "pecho", "peso_corporal"),
  e("fondos-pecho", "Fondos en paralelas (pecho)", "pecho", "peso_corporal"),
  e("pullover-mancuerna", "Pullover con mancuerna", "pecho", "mancuernas"),
  e("press-svend", "Press Svend", "pecho", "peso_corporal"),
  e("aperturas-bandas", "Aperturas con bandas", "pecho", "bandas"),

  // ============ ESPALDA ============
  e("dominadas", "Dominadas (pull-ups)", "espalda", "peso_corporal"),
  e("dominadas-supinas", "Dominadas supinas (chin-ups)", "espalda", "peso_corporal"),
  e("dominadas-neutras", "Dominadas neutras", "espalda", "peso_corporal"),
  e("dominadas-asistidas", "Dominadas asistidas", "espalda", "maquina"),
  e("jalon-polea-alta", "Jalón al pecho en polea", "espalda", "polea"),
  e("jalon-supino-polea", "Jalón supino en polea", "espalda", "polea"),
  e("jalon-cerrado-polea", "Jalón cerrado (triángulo)", "espalda", "polea"),
  e("remo-barra", "Remo con barra", "espalda", "barra"),
  e("remo-pendlay", "Remo Pendlay", "espalda", "barra"),
  e("remo-yates", "Remo Yates (supino)", "espalda", "barra"),
  e("remo-mancuerna", "Remo con mancuerna a una mano", "espalda", "mancuernas"),
  e("remo-mancuernas-banco", "Remo con mancuernas en banco", "espalda", "mancuernas"),
  e("remo-t", "Remo en T (T-bar row)", "espalda", "barra"),
  e("remo-maquina", "Remo en máquina", "espalda", "maquina"),
  e("remo-polea-sentado", "Remo sentado en polea", "espalda", "polea"),
  e("remo-polea-pie", "Remo de pie en polea", "espalda", "polea"),
  e("remo-kettlebell", "Remo con kettlebell", "espalda", "kettlebell"),
  e("pullover-polea", "Pullover en polea alta", "espalda", "polea"),
  e("peso-muerto-convencional", "Peso muerto convencional", "espalda", "barra"),
  e("peso-muerto-sumo", "Peso muerto sumo", "espalda", "barra"),
  e("peso-muerto-rumano", "Peso muerto rumano", "espalda", "barra"),
  e("peso-muerto-mancuernas", "Peso muerto con mancuernas", "espalda", "mancuernas"),
  e("peso-muerto-trap-bar", "Peso muerto con barra trap", "espalda", "barra"),
  e("hiperextensiones", "Hiperextensiones (espalda baja)", "espalda", "peso_corporal"),
  e("good-mornings", "Good mornings", "espalda", "barra"),
  e("face-pull", "Face pull", "espalda", "polea"),
  e("encogimiento-barra", "Encogimientos con barra", "espalda", "barra"),
  e("encogimiento-mancuernas", "Encogimientos con mancuernas", "espalda", "mancuernas"),
  e("remo-invertido", "Remo invertido", "espalda", "peso_corporal"),
  e("pull-down-bandas", "Jalón con bandas", "espalda", "bandas"),

  // ============ HOMBROS ============
  e("press-militar-barra", "Press militar con barra", "hombros", "barra"),
  e("press-militar-sentado", "Press militar sentado con barra", "hombros", "barra"),
  e("press-arnold", "Press Arnold", "hombros", "mancuernas"),
  e("press-mancuernas-sentado", "Press de hombros con mancuernas", "hombros", "mancuernas"),
  e("press-hombros-maquina", "Press de hombros en máquina", "hombros", "maquina"),
  e("press-smith-hombros", "Press de hombros en Smith", "hombros", "smith"),
  e("push-press", "Push press", "hombros", "barra"),
  e("elevaciones-laterales", "Elevaciones laterales con mancuernas", "hombros", "mancuernas"),
  e("elevaciones-laterales-polea", "Elevaciones laterales en polea", "hombros", "polea"),
  e("elevaciones-laterales-maquina", "Elevaciones laterales en máquina", "hombros", "maquina"),
  e("elevaciones-frontales-mancuernas", "Elevaciones frontales con mancuernas", "hombros", "mancuernas"),
  e("elevaciones-frontales-barra", "Elevaciones frontales con barra", "hombros", "barra"),
  e("elevaciones-frontales-polea", "Elevaciones frontales en polea", "hombros", "polea"),
  e("pajaros-mancuernas", "Pájaros con mancuernas (rear delt)", "hombros", "mancuernas"),
  e("pajaros-maquina", "Pájaros en máquina (reverse pec deck)", "hombros", "maquina"),
  e("pajaros-polea", "Pájaros en polea", "hombros", "polea"),
  e("remo-menton-barra", "Remo al mentón con barra", "hombros", "barra"),
  e("remo-menton-polea", "Remo al mentón en polea", "hombros", "polea"),
  e("handstand-push-up", "Flexiones en pino", "hombros", "peso_corporal"),
  e("pike-push-up", "Pike push-up", "hombros", "peso_corporal"),
  e("elevaciones-bandas", "Elevaciones laterales con bandas", "hombros", "bandas"),
  e("kb-press", "Press con kettlebell", "hombros", "kettlebell"),

  // ============ BÍCEPS ============
  e("curl-barra", "Curl con barra", "biceps", "barra"),
  e("curl-barra-z", "Curl con barra Z", "biceps", "barra"),
  e("curl-mancuernas", "Curl con mancuernas", "biceps", "mancuernas"),
  e("curl-alternado", "Curl alternado con mancuernas", "biceps", "mancuernas"),
  e("curl-martillo", "Curl martillo", "biceps", "mancuernas"),
  e("curl-concentrado", "Curl concentrado", "biceps", "mancuernas"),
  e("curl-inclinado", "Curl inclinado con mancuernas", "biceps", "mancuernas"),
  e("curl-predicador-barra", "Curl predicador con barra", "biceps", "barra"),
  e("curl-predicador-mancuerna", "Curl predicador con mancuerna", "biceps", "mancuernas"),
  e("curl-predicador-maquina", "Curl predicador en máquina", "biceps", "maquina"),
  e("curl-polea", "Curl en polea baja", "biceps", "polea"),
  e("curl-polea-soga", "Curl con soga en polea", "biceps", "polea"),
  e("curl-polea-alta", "Curl en polea alta (doble bíceps)", "biceps", "polea"),
  e("curl-spider", "Curl spider", "biceps", "mancuernas"),
  e("curl-zottman", "Curl Zottman", "biceps", "mancuernas"),
  e("curl-bandas", "Curl con bandas", "biceps", "bandas"),

  // ============ TRÍCEPS ============
  e("press-frances-barra", "Press francés con barra", "triceps", "barra"),
  e("press-frances-mancuernas", "Press francés con mancuernas", "triceps", "mancuernas"),
  e("extension-triceps-polea", "Extensión de tríceps en polea", "triceps", "polea"),
  e("extension-triceps-polea-soga", "Extensión con soga en polea", "triceps", "polea"),
  e("extension-triceps-polea-supina", "Extensión supina en polea", "triceps", "polea"),
  e("patada-triceps", "Patada de tríceps con mancuerna", "triceps", "mancuernas"),
  e("patada-triceps-polea", "Patada de tríceps en polea", "triceps", "polea"),
  e("fondos-paralelas", "Fondos en paralelas", "triceps", "peso_corporal"),
  e("fondos-banco", "Fondos en banco", "triceps", "peso_corporal"),
  e("fondos-maquina", "Fondos en máquina", "triceps", "maquina"),
  e("press-cerrado-barra", "Press cerrado con barra", "triceps", "barra"),
  e("press-cerrado-smith", "Press cerrado en Smith", "triceps", "smith"),
  e("extension-triceps-mancuerna-cabeza", "Extensión a una mano sobre la cabeza", "triceps", "mancuernas"),
  e("rompecraneos", "Rompecráneos (skull crusher)", "triceps", "barra"),
  e("flexiones-diamante-triceps", "Flexiones diamante", "triceps", "peso_corporal"),
  e("kickback-bandas", "Kickback con bandas", "triceps", "bandas"),

  // ============ ANTEBRAZOS ============
  e("wrist-curl-barra", "Curl de muñeca con barra", "antebrazos", "barra"),
  e("wrist-curl-mancuernas", "Curl de muñeca con mancuernas", "antebrazos", "mancuernas"),
  e("wrist-curl-inverso", "Curl inverso de muñeca", "antebrazos", "barra"),
  e("curl-reverso-barra", "Curl reverso con barra", "antebrazos", "barra"),
  e("farmer-walk", "Farmer walk", "antebrazos", "mancuernas"),
  e("dead-hang", "Dead hang (colgarse de la barra)", "antebrazos", "peso_corporal"),
  e("plate-pinch", "Pinch con discos", "antebrazos", "otro"),
  e("wrist-roller", "Wrist roller", "antebrazos", "otro"),

  // ============ CUÁDRICEPS ============
  e("sentadilla-barra", "Sentadilla con barra (back squat)", "cuadriceps", "barra"),
  e("sentadilla-frontal", "Sentadilla frontal (front squat)", "cuadriceps", "barra"),
  e("sentadilla-smith", "Sentadilla en Smith", "cuadriceps", "smith"),
  e("sentadilla-mancuernas", "Sentadilla goblet con mancuerna", "cuadriceps", "mancuernas"),
  e("sentadilla-kettlebell", "Sentadilla goblet con kettlebell", "cuadriceps", "kettlebell"),
  e("sentadilla-bulgara", "Sentadilla búlgara", "cuadriceps", "mancuernas"),
  e("sentadilla-hack", "Hack squat", "cuadriceps", "maquina"),
  e("prensa-piernas", "Prensa de piernas (45º)", "cuadriceps", "maquina"),
  e("prensa-horizontal", "Prensa horizontal", "cuadriceps", "maquina"),
  e("extension-cuadriceps", "Extensión de cuádriceps (leg extension)", "cuadriceps", "maquina"),
  e("zancada-mancuernas", "Zancadas con mancuernas", "cuadriceps", "mancuernas"),
  e("zancada-caminando", "Zancadas caminando", "cuadriceps", "mancuernas"),
  e("zancada-barra", "Zancadas con barra", "cuadriceps", "barra"),
  e("step-up-mancuernas", "Step-up con mancuernas", "cuadriceps", "mancuernas"),
  e("step-up-barra", "Step-up con barra", "cuadriceps", "barra"),
  e("sentadilla-pistol", "Sentadilla a una pierna (pistol)", "cuadriceps", "peso_corporal"),
  e("sentadilla-libre", "Sentadilla sin peso", "cuadriceps", "peso_corporal"),
  e("sentadilla-jump", "Sentadilla con salto", "cuadriceps", "peso_corporal"),
  e("wall-sit", "Sentadilla isométrica en pared", "cuadriceps", "peso_corporal"),
  e("sissy-squat", "Sissy squat", "cuadriceps", "peso_corporal"),

  // ============ ISQUIOTIBIALES ============
  e("curl-femoral-tumbado", "Curl femoral tumbado", "isquios", "maquina"),
  e("curl-femoral-sentado", "Curl femoral sentado", "isquios", "maquina"),
  e("curl-femoral-pie", "Curl femoral de pie", "isquios", "maquina"),
  e("peso-muerto-rumano-mancuernas", "Peso muerto rumano con mancuernas", "isquios", "mancuernas"),
  e("peso-muerto-piernas-rigidas", "Peso muerto piernas rígidas", "isquios", "barra"),
  e("peso-muerto-una-pierna", "Peso muerto a una pierna", "isquios", "mancuernas"),
  e("nordic-curl", "Nordic curl", "isquios", "peso_corporal"),
  e("glute-ham-raise", "Glute-ham raise", "isquios", "maquina"),
  e("buenos-dias-barra", "Buenos días con barra", "isquios", "barra"),

  // ============ GLÚTEOS ============
  e("hip-thrust-barra", "Hip thrust con barra", "gluteos", "barra"),
  e("hip-thrust-maquina", "Hip thrust en máquina", "gluteos", "maquina"),
  e("hip-thrust-mancuerna", "Hip thrust con mancuerna", "gluteos", "mancuernas"),
  e("hip-thrust-una-pierna", "Hip thrust a una pierna", "gluteos", "peso_corporal"),
  e("puente-gluteos", "Puente de glúteos", "gluteos", "peso_corporal"),
  e("patada-gluteo-polea", "Patada de glúteo en polea", "gluteos", "polea"),
  e("patada-gluteo-maquina", "Patada de glúteo en máquina", "gluteos", "maquina"),
  e("abduccion-cadera-maquina", "Abducción de cadera en máquina", "gluteos", "maquina"),
  e("abduccion-bandas", "Abducción con bandas", "gluteos", "bandas"),
  e("clamshell-bandas", "Clamshell con bandas", "gluteos", "bandas"),
  e("kickback-bandas-gluteo", "Kickback de glúteo con bandas", "gluteos", "bandas"),
  e("sumo-deadlift-mancuerna", "Peso muerto sumo con mancuerna", "gluteos", "mancuernas"),
  e("kb-swing", "KB swing", "gluteos", "kettlebell"),
  e("frog-pump", "Frog pump", "gluteos", "peso_corporal"),
  e("cossack-squat", "Cossack squat", "gluteos", "peso_corporal"),

  // ============ GEMELOS / PANTORRILLAS ============
  e("elevacion-gemelos-pie", "Elevación de gemelos de pie", "pantorrillas", "maquina"),
  e("elevacion-gemelos-sentado", "Elevación de gemelos sentado", "pantorrillas", "maquina"),
  e("elevacion-gemelos-prensa", "Elevación de gemelos en prensa", "pantorrillas", "maquina"),
  e("elevacion-gemelos-smith", "Elevación de gemelos en Smith", "pantorrillas", "smith"),
  e("elevacion-gemelos-mancuernas", "Elevación de gemelos con mancuernas", "pantorrillas", "mancuernas"),
  e("elevacion-gemelos-una-pierna", "Elevación de gemelos a una pierna", "pantorrillas", "peso_corporal"),
  e("burrito-gemelos", "Donkey calf raise", "pantorrillas", "maquina"),
  e("salto-soga-gemelos", "Salto a la soga", "pantorrillas", "otro"),

  // ============ ABDOMEN ============
  e("crunch", "Crunch abdominal", "abs", "peso_corporal"),
  e("crunch-polea", "Crunch en polea (rezo)", "abs", "polea"),
  e("crunch-maquina", "Crunch en máquina", "abs", "maquina"),
  e("elevacion-piernas", "Elevación de piernas colgado", "abs", "peso_corporal"),
  e("elevacion-rodillas", "Elevación de rodillas colgado", "abs", "peso_corporal"),
  e("elevacion-piernas-tumbado", "Elevación de piernas tumbado", "abs", "peso_corporal"),
  e("sit-up", "Sit-up", "abs", "peso_corporal"),
  e("sit-up-declinado", "Sit-up declinado", "abs", "peso_corporal"),
  e("toes-to-bar", "Toes to bar", "abs", "peso_corporal"),
  e("v-up", "V-up", "abs", "peso_corporal"),
  e("crunch-bicicleta", "Crunch bicicleta", "abs", "peso_corporal"),
  e("ab-wheel", "Rueda abdominal (ab wheel)", "abs", "otro"),
  e("rodillas-pecho-banco", "Rodillas al pecho en banco", "abs", "peso_corporal"),
  e("dragon-flag", "Dragon flag", "abs", "peso_corporal"),
  e("hollow-hold", "Hollow hold", "abs", "peso_corporal"),

  // ============ CORE ============
  e("plancha", "Plancha frontal", "core", "peso_corporal"),
  e("plancha-lateral", "Plancha lateral", "core", "peso_corporal"),
  e("plancha-rkc", "Plancha RKC", "core", "peso_corporal"),
  e("mountain-climbers", "Mountain climbers", "core", "peso_corporal"),
  e("russian-twist", "Russian twist", "core", "peso_corporal"),
  e("russian-twist-peso", "Russian twist con peso", "core", "mancuernas"),
  e("pallof-press", "Pallof press en polea", "core", "polea"),
  e("pallof-press-bandas", "Pallof press con bandas", "core", "bandas"),
  e("dead-bug", "Dead bug", "core", "peso_corporal"),
  e("bird-dog", "Bird dog", "core", "peso_corporal"),
  e("woodchopper-polea", "Leñador en polea", "core", "polea"),
  e("cable-twist", "Twist en polea", "core", "polea"),
  e("kb-windmill", "Windmill con kettlebell", "core", "kettlebell"),
  e("turkish-get-up", "Turkish get-up", "core", "kettlebell"),
  e("suitcase-carry", "Suitcase carry", "core", "mancuernas"),
  e("farmer-carry", "Farmer carry", "core", "mancuernas"),

  // ============ CARDIO ============
  e("cinta-correr", "Cinta de correr", "cardio", "maquina"),
  e("cinta-caminar-inclinada", "Caminata inclinada en cinta", "cardio", "maquina"),
  e("bicicleta-estatica", "Bicicleta estática", "cardio", "maquina"),
  e("bicicleta-spinning", "Spinning", "cardio", "maquina"),
  e("eliptica", "Elíptica", "cardio", "maquina"),
  e("remo-ergometro", "Remo ergómetro", "cardio", "maquina"),
  e("escaladora", "Escaladora (stair master)", "cardio", "maquina"),
  e("asalto-bike", "Assault bike", "cardio", "maquina"),
  e("ski-erg", "Ski erg", "cardio", "maquina"),
  e("salto-cuerda", "Saltar la soga", "cardio", "otro"),
  e("burpees", "Burpees", "cardio", "peso_corporal"),
  e("jumping-jacks", "Jumping jacks", "cardio", "peso_corporal"),
  e("high-knees", "High knees", "cardio", "peso_corporal"),
  e("box-jump", "Box jump", "cardio", "otro"),
  e("sprint", "Sprint", "cardio", "peso_corporal"),
  e("trote-aire-libre", "Trote al aire libre", "cardio", "peso_corporal"),
  e("caminata", "Caminata", "cardio", "peso_corporal"),

  // ============ CUERPO COMPLETO ============
  e("clean-and-press", "Clean and press", "full_body", "barra"),
  e("power-clean", "Power clean", "full_body", "barra"),
  e("hang-clean", "Hang clean", "full_body", "barra"),
  e("snatch", "Snatch", "full_body", "barra"),
  e("thruster-barra", "Thruster con barra", "full_body", "barra"),
  e("thruster-mancuernas", "Thruster con mancuernas", "full_body", "mancuernas"),
  e("kb-snatch", "Snatch con kettlebell", "full_body", "kettlebell"),
  e("kb-clean", "Clean con kettlebell", "full_body", "kettlebell"),
  e("man-maker", "Man maker", "full_body", "mancuernas"),
  e("devils-press", "Devil's press", "full_body", "mancuernas"),
  e("burpee-pull-up", "Burpee pull-up", "full_body", "peso_corporal"),
  e("wall-ball", "Wall ball", "full_body", "otro"),
  e("sled-push", "Empuje de trineo (sled push)", "full_body", "otro"),
  e("sled-pull", "Arrastre de trineo (sled pull)", "full_body", "otro"),
  e("battle-ropes", "Battle ropes", "full_body", "otro"),
  e("bear-crawl", "Bear crawl", "full_body", "peso_corporal"),
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

// Pre-compute search index once at module load.
const SEARCH_INDEX: { ex: LibraryExercise; haystack: string }[] = EXERCISE_LIBRARY.map((ex) => ({
  ex,
  haystack: normalize(`${ex.name} ${MUSCLE_LABEL[ex.muscle]} ${EQUIPMENT_LABEL[ex.equipment]}`),
}));

export function searchExercises(
  query: string,
  muscle?: LibraryMuscle | null,
  equipment?: LibraryEquipment | null,
): LibraryExercise[] {
  const q = normalize(query);
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const out: LibraryExercise[] = [];
  for (const { ex, haystack } of SEARCH_INDEX) {
    if (muscle && ex.muscle !== muscle) continue;
    if (equipment && ex.equipment !== equipment) continue;
    if (tokens.length > 0 && !tokens.every((t) => haystack.includes(t))) continue;
    out.push(ex);
  }
  return out;
}

export function getExerciseById(id: string | null | undefined): LibraryExercise | undefined {
  if (!id) return undefined;
  return EXERCISE_LIBRARY.find((x) => x.id === id);
}