
-- Profile table
CREATE TABLE public.ministry_profile (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ministries text[] NOT NULL DEFAULT '{}',
  onboarded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ministry_profile TO authenticated;
GRANT ALL ON public.ministry_profile TO service_role;

ALTER TABLE public.ministry_profile ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own ministry profile"
  ON public.ministry_profile
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER ministry_profile_set_updated_at
  BEFORE UPDATE ON public.ministry_profile
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Expand allowed types on ministry_items (keep legacy values for existing rows)
ALTER TABLE public.ministry_items DROP CONSTRAINT IF EXISTS ministry_items_type_check;
ALTER TABLE public.ministry_items ADD CONSTRAINT ministry_items_type_check CHECK (type = ANY (ARRAY[
  -- legacy
  'reunion_jovenes','reunion_lideres','evento','predicacion','otro',
  -- liderazgo (jovenes/preado/adolescentes)
  'pastoral','reunion','actividad_recreativa',
  -- matrimonios
  'consejeria','taller',
  -- evangelismo
  'salida_evangelistica','seguimiento',
  -- audiovisuales
  'servicio_av','ensayo_tecnico','produccion_contenido',
  -- alabanza
  'ensayo','servicio_musical','set_list',
  -- otros
  'tarea'
]));
