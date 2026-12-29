-- =====================================================================
-- 0004_storage.sql — bucket privado `documentos` e policies de storage
-- =====================================================================
--
-- RENOMEADA. O plano §2 chama este arquivo de `0003b_storage.sql`, para marcar
-- que é adendo do 0003. Esse nome NÃO FUNCIONA: a CLI do Supabase exige
-- `<digitos>_nome.sql` e descarta o arquivo com um "Skipping migration
-- 0003b_storage.sql..." no meio do log — e o `db reset` termina com "Finished"
-- assim mesmo. O resultado seria um bucket privado que nunca foi criado, com o
-- reset dando sucesso: exatamente a classe de falha silenciosa que esta fase
-- existe para não ter. Virou `0004`. Atualizar a tabela do plano §2.
--
-- Esta migration NÃO está no PRD nem no system design, e é obrigatória aqui
-- (plano §2). O critério de saída da fase é uma restauração completa executada
-- em ambiente limpo e registrada no runbook — e o storage tem backup
-- independente do banco (system design §300: "documento perdido com registro
-- preservado gera inconsistência silenciosa"). Não se prova restauração de
-- storage que não existe.
--
-- O bucket é criado agora, vazio de conteúdo mas não de configuração: limite de
-- tamanho, whitelist de MIME e policies. O `documento` que vai usá-lo é da Fase
-- 2.5; o que precisa existir na Fase 0 é o alvo do backup e o padrão de acesso.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Bucket
-- ---------------------------------------------------------------------
-- `public = false` é o ponto inteiro. O system design lista, entre as regras
-- que não se quebram: "nunca tornar bucket de documentos público, nem
-- temporariamente para depuração". Bucket público serve o arquivo por URL
-- adivinhável, sem passar por RLS e sem deixar rastro no audit_log.
--
-- Acesso é só por URL assinada com TTL de 5 minutos (system design §804).
--
-- Restrições de upload do PRD §731: whitelist de MIME e 10 MB por arquivo.
-- Declaradas aqui e não só na aplicação porque validação que mora apenas no
-- cliente do upload é sugestão, não limite — o Storage recusa no servidor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos',
  'documentos',
  false,
  10485760,                                                   -- 10 MB (PRD §731)
  array['application/pdf', 'image/jpeg', 'image/png']         -- whitelist (PRD §731)
)
on conflict (id) do update
  set public             = false,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- O `do update` acima é deliberado e não é preguiça de idempotência: se alguém
-- tornar o bucket público pelo Studio para depurar, a próxima aplicação das
-- migrations desfaz. É o único item desta fase que alguém consegue afrouxar
-- por clique, sem passar por code review.


-- ---------------------------------------------------------------------
-- 2. Policies
-- ---------------------------------------------------------------------
-- `storage.objects` já vem com RLS habilitada pelo Supabase e sem policy
-- nenhuma, ou seja, negando tudo por padrão. As policies abaixo abrem o mínimo,
-- sempre escopadas a `bucket_id = 'documentos'` — sem esse predicado elas
-- valeriam para qualquer bucket futuro, inclusive um criado depois por outra
-- migration, com outra sensibilidade.
--
-- Papéis vêm da linha "Processo e dossiê" da matriz RBAC (PRD §6):
-- Pároco `L`, Secretaria `L E`, Admin `L`, todos os outros `X`.
--
-- `anon` não aparece em nenhuma delas. A allowlist de exposição anônima da
-- Fase 0 é vazia, e `tests/rls/cobertura.test.ts` verifica isso.

create policy documentos_leitura
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'documentos'
    and (select public.tem_papel(array['paroco', 'secretaria', 'admin']::public.papel_sistema[]))
  );

create policy documentos_upload
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'documentos'
    and (select public.tem_papel(array['secretaria']::public.papel_sistema[]))
  );

create policy documentos_atualizacao
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'documentos'
    and (select public.tem_papel(array['secretaria']::public.papel_sistema[]))
  )
  with check (
    bucket_id = 'documentos'
    and (select public.tem_papel(array['secretaria']::public.papel_sistema[]))
  );

-- SEM POLICY DE DELETE, de propósito.
--
-- Documento recusado não é documento apagado: `documento.motivo_rejeicao`
-- existe no DBML justamente para isso, e a rejeição é mudança de estado. E o
-- descarte por retenção é dirigido por `documento.expurgo_previsto_em`, que é
-- `not null` para forçar política de retenção por desenho (PRD §622) — quem
-- executa esse expurgo é job do caminho B, não usuário de tela.
--
-- Dar delete à secretaria transformaria "errei o upload" e "expurgo por
-- retenção" na mesma operação, sem distinção no log.

-- O envelope `(select ...)` é o mesmo cuidado das policies de `public`: solto,
-- `tem_papel()` seria avaliado uma vez por objeto listado. Uma pasta de
-- processo com muitos anexos transformaria isso em timeout.


-- ---------------------------------------------------------------------
-- 3. Lacuna registrada: auditoria de upload
-- ---------------------------------------------------------------------
-- A regra da fase é "nenhuma tabela sobe sem RLS, policies, índices e trigger
-- de auditoria no mesmo arquivo". `storage.objects` não é tabela nossa — é do
-- Supabase, com triggers internos próprios — e pendurar `fn_audit()` nela
-- traria risco de interferir no ciclo de upload multipart por um ganho que a
-- Fase 0 não colhe: não há documento para auditar antes da Fase 2.5.
--
-- A decisão é registrar em vez de improvisar: o upload e a leitura de documento
-- são auditados na Fase 2.5, pela aplicação, com `audit_registrar('export'|
-- 'select_sensivel', 'documento', ...)`, no mesmo commit que criar a tabela
-- `documento`. Anotar em docs/runbook.md junto com a restauração.
--
-- A trava de cobertura do 0003 continua válida e não é afetada: ela varre
-- apenas `public`.

notify pgrst, 'reload schema';
