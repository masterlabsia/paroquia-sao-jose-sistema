import postgres from 'postgres'

export const PREFIXO_TESTE = 'Teste Automatizado'

function conectarComoDono() {
  const url = process.env.DATABASE_URL_INTROSPECCAO
  if (!url || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
    throw new Error('Os testes só entram como dono no banco local.')
  }
  return postgres(url, { max: 1 })
}

/** Cartão de um ano qualquer: pela aplicação, só se assina perto do aniversário. */
export async function prepararCartao(
  dizimista: string,
  ano: number,
  conta: string,
  entregue = false,
) {
  const sql = conectarComoDono()
  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('app.origem', 'teste:cartao', true)`
      await tx`insert into public.cartao_aniversario
        (dizimista_id, ano, assinado_por, assinado_em, entregue_por, entregue_em)
        values (${dizimista}, ${ano}, ${conta}, now(),
                ${entregue ? conta : null}, ${entregue ? new Date() : null})`
    })
  } finally {
    await sql.end()
  }
}

/** Como se a pessoa estivesse inscrita desde aquele dia. */
export async function inscritoDesde(dizimista: string, dia: string) {
  const sql = conectarComoDono()
  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('app.origem', 'teste:inscricao', true)`
      await tx`update public.dizimista set criado_em = ${`${dia}T12:00:00-03:00`}
                 where id = ${dizimista}`
    })
  } finally {
    await sql.end()
  }
}

/** Como a importação deixa: avisos a conferir e, às vezes, sem telefone. */
export async function deixarComoImportado(
  dizimista: string,
  pendencias: string[],
  semTelefone = false,
) {
  const sql = conectarComoDono()
  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('app.origem', 'teste:importado', true)`
      await tx`update public.dizimista set pendencias = ${pendencias} where id = ${dizimista}`
      if (semTelefone) {
        await tx`update public.pessoa set telefone = null
                   where id = (select pessoa_id from public.dizimista where id = ${dizimista})`
      }
    })
  } finally {
    await sql.end()
  }
}

/** Com contribuição ou recibo, a FK recusa: para esses, `limparDizimo`. */
export async function apagarLotesVazios(lotes: string[]) {
  const sql = conectarComoDono()
  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('app.origem', 'teste:limpeza', true)`
      await tx`delete from public.lote_indicacao where lote_id = any(${lotes}::uuid[])`
      await tx`delete from public.lote_aprovacao where lote_id = any(${lotes}::uuid[])`
      await tx`delete from public.lote_lancamento where id = any(${lotes}::uuid[])`
    })
  } finally {
    await sql.end()
  }
}

/**
 * Para quem liga a chave, se o teste parar no meio. Não entra em `limparDizimo`:
 * a chave é uma só, e a limpeza de um arquivo a desligava no meio do outro.
 */
export async function desligarChaveDaSecretaria() {
  const sql = conectarComoDono()
  try {
    await sql.begin(async (tx) => {
      await tx`select set_config('app.origem', 'teste:limpeza', true)`
      await tx`update public.paroquia set secretaria_registra_dizimo = false
                 where secretaria_registra_dizimo`
    })
  } finally {
    await sql.end()
  }
}

/**
 * Apaga o que os testes do Dízimo criaram, e só isso. A aplicação não apaga
 * nada, então é preciso entrar como dono do banco — por isso a trava de host.
 */
export async function limparDizimo(lotes: string[], prefixo: string = PREFIXO_TESTE) {
  const sql = conectarComoDono()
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
      // Extrato de período não tem lote: vão os que somaram um lote daqui, e só de
      // datas que nenhum uso real alcança.
      const recibos = (
        await tx<{ id: string }[]>`
          select r.id from public.recibo r
           where r.lote_id = any(${lotes}::uuid[])
              or (r.periodo_fim < '2010-01-01' and exists (
                    select 1 from public.lote_lancamento l
                     where l.id = any(${lotes}::uuid[])
                       and l.data between r.periodo_inicio and r.periodo_fim))`
      ).map((l) => l.id)
      await tx`delete from public.recibo where id = any(${recibos}::uuid[]) and via_de is not null`
      await tx`delete from public.recibo where id = any(${recibos}::uuid[])`
      await tx`delete from public.correcao_pedida where lote_id = any(${lotes}::uuid[])`
      await tx`delete from public.contribuicao where lote_id = any(${lotes}::uuid[])
                 and substitui_id is not null`
      await tx`delete from public.contribuicao where lote_id = any(${lotes}::uuid[])`
      await tx`delete from public.lote_indicacao where lote_id = any(${lotes}::uuid[])`
      await tx`delete from public.lote_aprovacao where lote_id = any(${lotes}::uuid[])`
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
    })
  } finally {
    await sql.end()
  }
}
