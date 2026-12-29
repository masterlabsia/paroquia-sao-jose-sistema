-- =====================================================================
-- 0006_pessoa.sql — o cadastro único, no tamanho que o Dízimo precisa
-- =====================================================================
-- SDD 001 (docs/sdd/001-dizimo.md), seções 5 e 8. Só o que o Dízimo usa: CPF,
-- núcleo familiar e o resto da Fase 1 entram quando tiverem uso (PRD §9.2).
--
-- Ninguém escreve direto nesta tabela. Quem grava são as funções do 0007, que
-- criam pessoa e inscrição juntas — por isso só há grant de select.
-- =====================================================================

-- "jose" precisa encontrar "José".
create extension if not exists unaccent with schema extensions;

-- `extensions.unaccent(text)` é stable porque o dicionário pode mudar. Com o
-- dicionário fixo o resultado é estável na prática, e só função immutable entra
-- em coluna gerada e em índice.
create or replace function public.sem_acento(p_texto text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, p_texto));
$$;

revoke execute on function public.sem_acento(text) from public, anon;
grant execute on function public.sem_acento(text) to authenticated, app_admin;


-- O dia de hoje na paróquia. `current_date` segue o fuso do servidor (UTC): às
-- 21h de sábado já seria domingo, e a missa das 18h cairia no dia errado.
create or replace function public.hoje()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

revoke execute on function public.hoje() from public, anon;
grant execute on function public.hoje() to authenticated, app_admin;


create table public.pessoa (
  id                  uuid primary key default gen_random_uuid(),
  paroquia_id         uuid not null references public.paroquia(id),

  nome                text not null,
  nome_preferido      text,

  -- Pode repetir: família divide aparelho, e o do mirim é o do responsável.
  -- Nulo só em cadastro importado; as funções de escrita exigem.
  telefone            text,
  telefone_whatsapp   boolean not null default false,
  telefone_secundario text,
  email               text,
  preferencia_contato text,
  observacao_contato  text,

  endereco            jsonb not null default '{}',

  -- Três colunas, e não um `date`: muita gente diz o dia e não o ano, e o
  -- alerta de aniversário só precisa do dia e do mês.
  nascimento_dia      smallint,
  nascimento_mes      smallint,
  nascimento_ano      smallint,
  casamento_em        date,

  -- Sem ficha em papel, é o que prova que o aviso foi apresentado, e por quem.
  aviso_versao        text,
  aviso_em            timestamptz,
  aviso_por           uuid references auth.users(id),

  criado_em           timestamptz not null default now(),
  criado_por          uuid references auth.users(id),
  atualizado_em       timestamptz,
  atualizado_por      uuid references auth.users(id),

  nome_busca          text generated always as (public.sem_acento(nome)) stored,

  constraint pessoa_nome_valido check (length(btrim(nome)) between 2 and 150),
  constraint pessoa_telefone_valido check (
    telefone ~ '^[1-9][0-9]{9,10}$' and
    (telefone_secundario is null or telefone_secundario ~ '^[1-9][0-9]{9,10}$')
  ),
  constraint pessoa_email_valido check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint pessoa_preferencia_valida check (
    preferencia_contato in ('whatsapp', 'ligacao', 'email', 'nenhum')
  ),
  constraint pessoa_textos_curtos check (
    length(nome_preferido) <= 80 and length(observacao_contato) <= 200 and length(email) <= 200
  ),
  -- Só as chaves previstas. jsonb sem isto vira depósito de campo que ninguém
  -- declarou, e é assim que CPF entra pela porta dos fundos.
  constraint pessoa_endereco_valido check (
    jsonb_typeof(endereco) = 'object'
    and endereco - array['cep', 'logradouro', 'numero', 'complemento', 'bairro',
                         'cidade', 'uf', 'referencia'] = '{}'::jsonb
  ),
  -- Ano 2000 quando não informado: é bissexto, então 29/02 passa. Data
  -- impossível (31/02) faz `make_date` lançar 22008, que também recusa.
  constraint pessoa_nascimento_valido check (
    case
      when nascimento_dia is null and nascimento_mes is null then nascimento_ano is null
      when nascimento_dia is null or nascimento_mes is null then false
      when nascimento_ano not between 1900 and 2100 then false
      else make_date(coalesce(nascimento_ano, 2000), nascimento_mes, nascimento_dia) is not null
    end
  ),
  constraint pessoa_aviso_coerente check ((aviso_versao is null) = (aviso_em is null))
);

comment on table public.pessoa is
  'Cadastro único. Dizimista é vínculo sobre a pessoa, não cadastro paralelo.';

create index pessoa_nome_busca on public.pessoa
  using gin (nome_busca extensions.gin_trgm_ops);
create index pessoa_aniversario on public.pessoa (nascimento_mes, nascimento_dia);
create index pessoa_telefone on public.pessoa (telefone);

alter table public.pessoa enable row level security;

-- A Pastoral lê só quem é dizimista: a policy dela está no 0007, porque depende
-- da tabela. Tesouraria NÃO entra aqui — RLS filtra linha, não coluna, e ela só
-- pode ver código e nome. Lê por `dizimistas_basico()`.
create policy pessoa_leitura
  on public.pessoa for select to authenticated
  using ((select public.tem_papel(array['paroco', 'admin', 'secretaria']::public.papel_sistema[])));

revoke all on public.pessoa from public, anon, authenticated, service_role;
grant select on public.pessoa to authenticated;

-- Tudo o que a pessoa informou fica fora do diff: o Conselho Econômico lê o
-- `audit_log` inteiro, e a matriz dá a ele X em Pessoa.
create trigger pessoa_audit
  after insert or update or delete on public.pessoa
  for each row execute function public.fn_audit(
    'nome', 'nome_preferido', 'nome_busca', 'telefone', 'telefone_whatsapp',
    'telefone_secundario', 'email', 'preferencia_contato', 'observacao_contato',
    'endereco', 'nascimento_dia', 'nascimento_mes', 'nascimento_ano', 'casamento_em'
  );

notify pgrst, 'reload schema';
