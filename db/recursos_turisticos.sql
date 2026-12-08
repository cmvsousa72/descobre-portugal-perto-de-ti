-- Execute este script no SQL Editor do projeto Supabase externo.
-- Não insere dados e não altera public.empresas.
BEGIN;

CREATE TABLE public.recursos_turisticos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  nome text NOT NULL,
  categoria text NOT NULL CHECK (categoria IN ('passadicos', 'museus', 'jardins', 'mercados_feiras')),
  distrito text NOT NULL CHECK (distrito IN (
    'aveiro', 'beja', 'braga', 'braganca', 'castelo_branco', 'coimbra',
    'evora', 'faro', 'guarda', 'leiria', 'lisboa', 'portalegre', 'porto',
    'santarem', 'setubal', 'viana_do_castelo', 'vila_real', 'viseu'
  )),
  concelho text NOT NULL,
  freguesia text,
  morada text,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  descricao text,
  horarios text,
  preco_entrada numeric(10, 2) CHECK (preco_entrada IS NULL OR preco_entrada >= 0),
  periodicidade text,
  dias_semana smallint[] CHECK (dias_semana IS NULL OR dias_semana <@ ARRAY[0,1,2,3,4,5,6]::smallint[]),
  extensao_km numeric(10, 2) CHECK (extensao_km IS NULL OR extensao_km >= 0),
  duracao_estimada integer NOT NULL CHECK (duracao_estimada > 0),
  dificuldade text,
  acessibilidade text,
  estacionamento text,
  contactos text,
  website text,
  fonte_oficial text,
  estado_funcionamento text NOT NULL DEFAULT 'pendente_confirmacao' CHECK (
    estado_funcionamento IN ('ativo', 'condicionado', 'encerrado', 'pendente_confirmacao')
  ),
  verificado boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.recursos_turisticos TO anon, authenticated;
GRANT ALL ON public.recursos_turisticos TO service_role;

ALTER TABLE public.recursos_turisticos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recursos_turisticos_leitura_publica"
  ON public.recursos_turisticos
  FOR SELECT
  TO anon, authenticated
  USING (true);

COMMENT ON COLUMN public.recursos_turisticos.duracao_estimada IS
  'Duração estimada em minutos; usada para futuros roteiros de 4h–5h.';
COMMENT ON COLUMN public.recursos_turisticos.dias_semana IS
  'Dias de funcionamento: 0=domingo, 1=segunda, ..., 6=sábado.';

CREATE INDEX recursos_turisticos_distrito_concelho_idx
  ON public.recursos_turisticos (distrito, concelho);
CREATE INDEX recursos_turisticos_categoria_idx
  ON public.recursos_turisticos (categoria);
CREATE INDEX recursos_turisticos_estado_funcionamento_idx
  ON public.recursos_turisticos (estado_funcionamento);

COMMIT;
