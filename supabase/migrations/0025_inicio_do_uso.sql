-- =====================================================================
-- 0025 — O mês em que o sistema passou a valer (DIZ-003-R01, #58)
-- =====================================================================
-- O acompanhamento só conta a partir dele: antes, a contribuição era no papel, e a
-- lista apontaria todo mundo. `null` é "ainda não informado", e não "desde sempre".
--
-- Nada muda em RLS nem na auditoria: `paroquia_atualizacao` já deixa só Pároco e
-- Administração alterarem, e `paroquia_audit` guarda quem mudou e quando.

alter table public.paroquia
  add column dizimo_inicio_do_uso date
    constraint paroquia_inicio_do_uso_valido check (
      extract(day from dizimo_inicio_do_uso) = 1 and dizimo_inicio_do_uso >= '2020-01-01'
    );

comment on column public.paroquia.dizimo_inicio_do_uso is
  'Mês em que o Dízimo passou a ser registrado aqui, sempre no dia 1. Nulo: não informado.';
