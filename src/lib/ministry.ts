import {
  Megaphone,
  Users,
  Baby,
  GraduationCap,
  Heart,
  Video,
  Music,
  Sparkles,
  type LucideIcon,
  BookOpen,
  Calendar,
  MessageCircle,
  HandHelping,
  Compass,
  Mic,
  ListMusic,
  Headphones,
  Film,
  Wrench,
  PartyPopper,
  ClipboardList,
} from "lucide-react";

export type MinistryId =
  | "evangelismo"
  | "lider_jovenes"
  | "lider_preadolescentes"
  | "lider_adolescentes"
  | "lider_matrimonios"
  | "audiovisuales"
  | "alabanza"
  | "limpieza"
  | "incorporacion"
  | "otros";

export const MINISTRIES: { id: MinistryId; label: string; icon: LucideIcon }[] = [
  { id: "evangelismo", label: "Evangelismo", icon: Megaphone },
  { id: "lider_jovenes", label: "Líder de jóvenes", icon: Users },
  { id: "lider_preadolescentes", label: "Líder de pre-adolescentes", icon: Baby },
  { id: "lider_adolescentes", label: "Líder de adolescentes", icon: GraduationCap },
  { id: "lider_matrimonios", label: "Líder de matrimonios", icon: Heart },
  { id: "audiovisuales", label: "Medios audiovisuales", icon: Video },
  { id: "alabanza", label: "Alabanza", icon: Music },
  { id: "limpieza", label: "Limpieza", icon: Sparkles },
  { id: "incorporacion", label: "Incorporación", icon: HandHelping },
  { id: "otros", label: "Otros", icon: Sparkles },
];

export type MinistryType =
  | "pastoral" | "reunion" | "predicacion" | "evento" | "actividad_recreativa"
  | "consejeria" | "taller"
  | "salida_evangelistica" | "seguimiento"
  | "servicio_av" | "ensayo_tecnico" | "produccion_contenido"
  | "ensayo" | "servicio_musical" | "set_list"
  | "tarea" | "otro"
  // legacy
  | "reunion_jovenes" | "reunion_lideres";

export const TYPE_META: Record<string, { label: string; icon: LucideIcon }> = {
  pastoral: { label: "Pastoral", icon: HandHelping },
  reunion: { label: "Reunión", icon: Users },
  predicacion: { label: "Predicación", icon: BookOpen },
  evento: { label: "Evento", icon: Calendar },
  actividad_recreativa: { label: "Actividad recreativa", icon: PartyPopper },
  consejeria: { label: "Consejería", icon: MessageCircle },
  taller: { label: "Taller", icon: ClipboardList },
  salida_evangelistica: { label: "Salida evangelística", icon: Compass },
  seguimiento: { label: "Seguimiento", icon: HandHelping },
  servicio_av: { label: "Servicio AV", icon: Video },
  ensayo_tecnico: { label: "Ensayo técnico", icon: Wrench },
  produccion_contenido: { label: "Producción de contenido", icon: Film },
  ensayo: { label: "Ensayo", icon: Headphones },
  servicio_musical: { label: "Servicio musical", icon: Mic },
  set_list: { label: "Set list", icon: ListMusic },
  tarea: { label: "Tarea", icon: ClipboardList },
  otro: { label: "Otro", icon: Sparkles },
  reunion_jovenes: { label: "Reunión jóvenes", icon: Users },
  reunion_lideres: { label: "Reunión líderes", icon: Users },
};

export const TYPES_BY_MINISTRY: Record<MinistryId, MinistryType[]> = {
  evangelismo: ["salida_evangelistica", "seguimiento", "predicacion", "evento"],
  lider_jovenes: ["pastoral", "reunion", "predicacion", "evento", "actividad_recreativa"],
  lider_preadolescentes: ["pastoral", "reunion", "actividad_recreativa", "evento"],
  lider_adolescentes: ["pastoral", "reunion", "predicacion", "evento", "actividad_recreativa"],
  lider_matrimonios: ["consejeria", "reunion", "taller", "evento"],
  audiovisuales: ["servicio_av", "ensayo_tecnico", "produccion_contenido"],
  alabanza: ["ensayo", "servicio_musical", "set_list"],
  limpieza: ["tarea", "reunion", "otro"],
  incorporacion: ["tarea", "reunion", "seguimiento", "otro"],
  otros: ["tarea", "reunion", "otro"],
};

export type Template = { type: MinistryType; title: string; minutes?: number };

export const TEMPLATES_BY_MINISTRY: Record<MinistryId, Template[]> = {
  evangelismo: [
    { type: "salida_evangelistica", title: "Salida evangelística", minutes: 90 },
    { type: "seguimiento", title: "Seguimiento", minutes: 30 },
  ],
  lider_jovenes: [
    { type: "pastoral", title: "Pastoral con joven", minutes: 60 },
    { type: "reunion", title: "Reunión de jóvenes", minutes: 90 },
    { type: "predicacion", title: "Preparar predicación", minutes: 60 },
  ],
  lider_preadolescentes: [
    { type: "pastoral", title: "Pastoral", minutes: 45 },
    { type: "actividad_recreativa", title: "Actividad recreativa", minutes: 90 },
  ],
  lider_adolescentes: [
    { type: "pastoral", title: "Pastoral con adolescente", minutes: 60 },
    { type: "reunion", title: "Reunión adolescentes", minutes: 90 },
  ],
  lider_matrimonios: [
    { type: "consejeria", title: "Consejería matrimonial", minutes: 60 },
    { type: "taller", title: "Taller", minutes: 90 },
  ],
  audiovisuales: [
    { type: "servicio_av", title: "Servicio audiovisual", minutes: 120 },
    { type: "ensayo_tecnico", title: "Ensayo técnico", minutes: 60 },
  ],
  alabanza: [
    { type: "ensayo", title: "Ensayo", minutes: 120 },
    { type: "servicio_musical", title: "Servicio musical", minutes: 90 },
    { type: "set_list", title: "Armar set list", minutes: 30 },
  ],
  limpieza: [
    { type: "tarea", title: "Tarea de limpieza", minutes: 60 },
    { type: "reunion", title: "Reunión de equipo", minutes: 45 },
  ],
  incorporacion: [
    { type: "seguimiento", title: "Seguimiento a nuevo", minutes: 30 },
    { type: "reunion", title: "Reunión de equipo", minutes: 45 },
  ],
  otros: [{ type: "tarea", title: "Nueva tarea" }],
};

export type OnboardingAnswers = {
  ages: Array<"preadolescentes" | "adolescentes" | "jovenes" | "matrimonios" | "matrimonios_jovenes" | "hombres" | "mujeres" | "no_aplica">;
  role: "principal" | "lider" | "colaborador" | null;
  teaches: "si" | "no" | null;
  pastorales: "si" | "no" | null;
  mixedMinistry: "audiovisuales" | "evangelismo" | "limpieza" | "incorporacion" | null;
};

export function recommendMinistries(a: OnboardingAnswers): MinistryId[] {
  const out = new Set<MinistryId>();
  if (a.ages.includes("no_aplica")) {
    if (a.mixedMinistry === "audiovisuales") out.add("audiovisuales");
    else if (a.mixedMinistry === "evangelismo") out.add("evangelismo");
    else if (a.mixedMinistry === "limpieza") out.add("limpieza");
    else if (a.mixedMinistry === "incorporacion") out.add("incorporacion");
  } else {
    if (a.ages.includes("preadolescentes")) out.add("lider_preadolescentes");
    if (a.ages.includes("adolescentes")) out.add("lider_adolescentes");
    if (a.ages.includes("jovenes")) out.add("lider_jovenes");
    if (a.ages.includes("matrimonios")) out.add("lider_matrimonios");
    if (a.ages.includes("matrimonios_jovenes")) out.add("lider_matrimonios");
    if (a.ages.includes("hombres") || a.ages.includes("mujeres")) out.add("otros");
  }
  if (out.size === 0) out.add("otros");
  return Array.from(out);
}

export function typesForMinistries(ms: string[]): MinistryType[] {
  const set = new Set<MinistryType>();
  for (const m of ms) {
    const list = TYPES_BY_MINISTRY[m as MinistryId];
    if (list) list.forEach((t) => set.add(t));
  }
  if (set.size === 0) {
    // fallback: viejos tipos
    return ["reunion_jovenes", "reunion_lideres", "evento", "predicacion", "otro"] as MinistryType[];
  }
  set.add("otro");
  return Array.from(set);
}

export function templatesForMinistries(ms: string[]): Template[] {
  const out: Template[] = [];
  for (const m of ms) {
    const list = TEMPLATES_BY_MINISTRY[m as MinistryId];
    if (list) out.push(...list);
  }
  return out;
}