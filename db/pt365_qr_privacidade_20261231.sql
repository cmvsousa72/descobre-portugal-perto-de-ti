-- Mantém registos históricos ocultos, sem permitir novos contactos numéricos em fichas públicas.
ALTER TABLE public.pt365_qr_parceiros ADD CONSTRAINT pt365_qr_public_sem_contacto_numerico
CHECK (oculto OR (nome !~ '[0-9]([[:space:]().+-]*[0-9]){8}' AND categoria !~ '[0-9]([[:space:]().+-]*[0-9]){8}'));
