-- =====================================================================
-- 0000_extensions.sql — extensões, fora do schema public
-- =====================================================================
--
-- Extensão instalada em `public` vira objeto do schema da aplicação: aparece
-- no `gen types`, no `drizzle-kit pull` e na superfície do PostgREST. O schema
-- `extensions` já existe em todo projeto Supabase e é onde elas pertencem.
--
-- Consequência que vale lembrar nas migrations seguintes: todo helper é
-- `security definer set search_path = ''`, então chamada a função de extensão
-- precisa ser qualificada (`extensions.digest(...)`, `extensions.similarity(...)`).
-- =====================================================================

create schema if not exists extensions;

-- pgcrypto: digest/hmac para `acesso_token.token_hash` e `documento.hash_sha256`
-- (Fase 2.5) e para o hash do e-mail em `login_falha` (plano §3.6).
-- Nota: `gen_random_uuid()` NÃO depende disto — é builtin do pg_catalog desde o
-- PostgreSQL 13. O banco aqui é o 17.6.
create extension if not exists pgcrypto with schema extensions;

-- pg_trgm: similaridade por trigrama na conciliação de extrato PIX
-- (PRD §7.3, passo 2: `similarity(contraparte_nome, ...) > 0.85`).
-- Entra agora porque criar extensão exige privilégio que a aplicação não terá
-- em produção; a Fase 1 só cria o índice GIN.
create extension if not exists pg_trgm with schema extensions;

notify pgrst, 'reload schema';
