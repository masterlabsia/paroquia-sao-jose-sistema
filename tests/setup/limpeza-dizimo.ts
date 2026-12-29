import postgres from 'postgres'

export const PREFIXO_TESTE = 'Teste Automatizado'

/**
 * Apaga o que os testes do Dízimo criaram, e só isso. A aplicação não apaga
 * nada, então é preciso entrar como dono do banco — por isso a trava de host.
 */
export async function limparDizimo(lotes: string[], prefixo: string = PREFIXO_TESTE) {
  const url = process.env.DATABASE_URL_INTROSPECCAO
  if (!url || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
    throw new Error('limparDizimo só roda contra o banco local.')
  }
  const sql = postgres(url, { max: 1 })
  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('app.origem', 'teste:limpeza', true)`
      // Antes de tudo: impede inscrição no meio da conta do código, lá embaixo, e
      // põe em fila duas limpezas ao mesmo tempo. No fim, uma esperava a outra.
      await tx`lock table public.dizimista in access exclusive mode`
      const pessoas = (
        await tx<{ id: string }[]>`
          select id from public.pessoa where nome like ${prefixo + '%'}`
      ).map((l) => l.id)
      const dizimistas = (
        await tx<{ id: string }[]>`
          select id from public.dizimista where pessoa_id = any(${pessoas}::uuid[])`
      ).map((l) => l.id)
      await tx`delete from public.recibo where lote_id = any(${lotes}::uuid[]) and via_de is not null`
      await tx`delete from public.recibo where lote_id = any(${lotes}::uuid[])
                 or (lote_id is null and periodo_inicio < '2002-01-01')`
      await tx`delete from public.contribuicao where lote_id = any(${lotes}::uuid[])
                 and substitui_id is not null`
      await tx`delete from public.contribuicao where lote_id = any(${lotes}::uuid[])`
      await tx`delete from public.lote_lancamento where id = any(${lotes}::uuid[])`
      await tx`delete from public.cartao_aniversario where dizimista_id = any(${dizimistas}::uuid[])`
      await tx`update public.dizimista set responsavel_dizimista_id = null
                 where id = any(${dizimistas}::uuid[])`
      await tx`delete from public.dizimista where id = any(${dizimistas}::uuid[])`
      await tx`delete from public.pessoa where id = any(${pessoas}::uuid[])`
      // Os testes gastam códigos. Volta para o seguinte ao maior que ficou.
      const [resto] = await tx<{ proximo: number }[]>`
        select coalesce(max(codigo), 0) + 1 as proximo from public.dizimista`
      await tx.unsafe(
        `alter table public.dizimista alter column codigo restart with ${Number(resto!.proximo)}`,
      )
      await tx`update public.paroquia set secretaria_registra_dizimo = false
                 where secretaria_registra_dizimo`
    })
  } finally {
    await sql.end()
  }
}
