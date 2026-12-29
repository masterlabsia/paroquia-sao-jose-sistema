import postgres from 'postgres'
import { afterAll, describe, expect, it } from 'vitest'

import { ALLOWLIST_ANONIMA } from '../setup/matriz-rbac'

// (b) do plano §5.2. Sete asserts estruturais. A saída vai para
// `docs/runbook.md` a cada deploy de fase.
//
// Isto NÃO substitui `negativo.test.ts`: aqui se prova que a proteção existe;
// lá, que ela funciona com um JWT real. Os dois juntos é que fecham.

const sql = postgres(process.env.DATABASE_URL_ADMIN!, { prepare: false, max: 1 })
afterAll(async () => {
  await sql.end()
})

describe('cobertura de RLS no schema public', () => {
  it('1. RLS habilitada em toda tabela', async () => {
    const sem = await sql<{ relname: string }[]>`
      select c.relname from pg_class c
       where c.relnamespace='public'::regnamespace and c.relkind='r' and not c.relrowsecurity`
    expect(sem.map((l) => l.relname)).toEqual([])
  })

  it('2. toda tabela tem ao menos uma policy', async () => {
    const sem = await sql<{ relname: string }[]>`
      select c.relname from pg_class c
       where c.relnamespace='public'::regnamespace and c.relkind='r'
         and not exists (select 1 from pg_policy p where p.polrelid = c.oid)`
    expect(sem.map((l) => l.relname)).toEqual([])
  })

  it('3. nenhuma policy expõe anon ou PUBLIC fora da allowlist', async () => {
    // `polroles = '{0}'` é PUBLIC. Na Fase 0 a allowlist é vazia.
    const expostas = await sql<{ relname: string; polname: string }[]>`
      select c.relname, p.polname
        from pg_policy p join pg_class c on c.oid = p.polrelid
       where c.relnamespace='public'::regnamespace
         and (p.polroles = '{0}'
              or exists (select 1 from pg_roles r
                          where r.oid = any(p.polroles) and r.rolname = 'anon'))`
    expect(expostas.filter((e) => !ALLOWLIST_ANONIMA.includes(e.relname))).toEqual([])
  })

  it('4. trigger de auditoria em toda tabela, exceto audit_log', async () => {
    // A exceção não é descuido: trigger de auditoria sobre `audit_log` é
    // recursão infinita.
    const sem = await sql<{ relname: string }[]>`
      select c.relname from pg_class c
       where c.relnamespace='public'::regnamespace and c.relkind='r'
         and c.relname <> 'audit_log'
         and not exists (
           select 1 from pg_trigger t
            where t.tgrelid = c.oid and not t.tgisinternal
              and t.tgfoid = 'public.fn_audit()'::regprocedure)`
    expect(sem.map((l) => l.relname)).toEqual([])
  })

  it('5. nenhuma função security definer com search_path mutável', async () => {
    const mutaveis = await sql<{ proname: string }[]>`
      select p.proname from pg_proc p
       where p.pronamespace='public'::regnamespace and p.prosecdef
         and not exists (
           select 1 from unnest(coalesce(p.proconfig, array[]::text[])) c
            where c like 'search\\_path=%')`
    expect(mutaveis.map((l) => l.proname)).toEqual([])
  })

  it('6. anon, authenticated e app_admin sem BYPASSRLS', async () => {
    // `postgres` e `service_role` TÊM bypassrls neste projeto e ficam fora de
    // propósito: são roles de plataforma, não da aplicação.
    const comBypass = await sql<{ rolname: string }[]>`
      select rolname from pg_roles
       where rolname in ('anon','authenticated','app_admin') and (rolbypassrls or rolsuper)`
    expect(comBypass.map((l) => l.rolname)).toEqual([])
  })

  it('7. nenhum grant de update, delete ou truncate em audit_log — para role algum', async () => {
    // Inclui o DONO: `postgres` tem esses privilégios implicitamente, e o 0002
    // os revoga. Se algum dia voltarem, este assert acusa.
    const grants = await sql<{ role: string; privilege_type: string }[]>`
      select coalesce(r.rolname, 'PUBLIC') as role, a.privilege_type
        from pg_class c
        cross join lateral aclexplode(c.relacl) a
        left join pg_roles r on r.oid = a.grantee
       where c.relnamespace='public'::regnamespace and c.relname='audit_log'
         and a.privilege_type in ('UPDATE','DELETE','TRUNCATE')`
    expect(grants).toEqual([])
  })

  it('extra: nenhuma função de public é executável por anon', async () => {
    // Não está nos sete do plano, e deveria: é o furo que o 0001 documenta —
    // default privilege NÃO fecha EXECUTE para PUBLIC, só o revoke nominal.
    const abertas = await sql<{ proname: string }[]>`
      select p.proname from pg_proc p
       where p.pronamespace='public'::regnamespace
         and has_function_privilege('anon', p.oid, 'execute')`
    expect(abertas.map((l) => l.proname)).toEqual([])
  })
})
