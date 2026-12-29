/**
 * Importa a lista antiga de dizimistas (SDD 001, seção 11).
 *
 *   npm run importar:dizimistas              confere e mostra só contagens
 *   npm run importar:dizimistas -- --gravar  grava, tudo ou nada
 *
 * Repetir não duplica. Nome e telefone nunca aparecem no terminal: o detalhe do
 * que precisa ser conferido vai para um arquivo em docs/base-dados/, fora do Git.
 *
 * Só banco local. Dado real em produção depende das pendências P6 e P7 (LGPD).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

import { config } from 'dotenv'
import postgres from 'postgres'

config({ path: '.env.local', quiet: true })

const { lerBase, NOME_INCOMPLETO, prepararImportacao } =
  await import('@/modules/dizimo/servidor/importacao')
const { ORIGEM_IMPORTACAO } = await import('@/modules/dizimo/dominio/historico')

const PASTA = 'docs/base-dados'
const { values, positionals } = parseArgs({
  options: { gravar: { type: 'boolean', default: false } },
  allowPositionals: true,
})
const arquivo = positionals[0] ?? `${PASTA}/Dízimo da Paróquia.md`

function parar(motivo: string): never {
  console.error(`\nNada foi gravado. ${motivo}\n`)
  process.exit(1)
}

const url = process.env.DATABASE_URL_INTROSPECCAO
if (!url) parar('Falta DATABASE_URL_INTROSPECCAO no .env.local.')
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  parar('Este script só grava no banco local. Produção depende das pendências P6 e P7.')
}

const { linhas, esperado } = lerBase(readFileSync(arquivo, 'utf8'))
const prontas = prepararImportacao(linhas)
if (esperado !== linhas.length) {
  parar(`O painel diz ${esperado ?? '?'} dizimistas, mas li ${linhas.length}. O formato mudou?`)
}

const contagem = new Map<string, number>()
for (const p of prontas.flatMap((l) => l.pendencias)) contagem.set(p, (contagem.get(p) ?? 0) + 1)
console.log(`\nLidos: ${prontas.length}, o mesmo total que o painel informa.`)
console.table(Object.fromEntries(contagem))
const fora = contagem.get(NOME_INCOMPLETO)
if (fora) console.log(`Ficam de fora, para inscrever à mão: ${fora}, com nome incompleto.`)

const sql = postgres(url, { max: 1, onnotice: () => {} })
// Depois do commit, uma falha é só do arquivo, e dizer "nada foi gravado" seria falso.
let gravou = false
try {
  const resultado = await sql.begin(async (tx) => {
    await tx`select set_config('app.origem', ${ORIGEM_IMPORTACAO}, true)`
    // Uma importação por vez, e nenhuma inscrição no meio da numeração.
    await tx`lock table public.dizimista in share row exclusive mode`
    const [antes] = await tx<{ total: number }[]>`
      select count(*)::int as total from public.dizimista`
    const existentes = new Set(
      (
        await tx<{ importacao_chave: string }[]>`
          select importacao_chave from public.dizimista where importacao_chave is not null`
      ).map((l) => l.importacao_chave),
    )
    const novas = prontas.filter(
      (l) => !existentes.has(l.chave) && !l.pendencias.includes(NOME_INCOMPLETO),
    )
    if (!values.gravar) return { antes: antes!.total, novas: novas.length }

    if (antes!.total === 0) {
      await tx`alter table public.dizimista alter column codigo restart with 1`
    }
    const [paroquia] = await tx<{ id: string }[]>`select id from public.paroquia limit 1`
    for (const linha of novas) {
      const [pessoa] = await tx<{ id: string }[]>`
        insert into public.pessoa (paroquia_id, nome, telefone)
        values (${paroquia!.id}, ${linha.nome}, ${linha.telefone})
        returning id`
      await tx`
        insert into public.dizimista (pessoa_id, pendencias, importacao_chave)
        values (${pessoa!.id}, ${linha.pendencias}, ${linha.chave})`
    }
    return { antes: antes!.total, novas: novas.length }
  })

  console.log(`Já no banco: ${resultado.antes}. Novos nesta lista: ${resultado.novas}.`)
  if (values.gravar) {
    gravou = true
    const codigos = new Map(
      (
        await sql<{ importacao_chave: string; codigo: number }[]>`
          select importacao_chave, codigo from public.dizimista where importacao_chave is not null`
      ).map((l) => [l.importacao_chave, l.codigo]),
    )
    const destino = `${PASTA}/pendencias-importacao.csv`
    const celula = (texto: string) => `"${texto.replaceAll('"', '""')}"`
    writeFileSync(
      destino,
      '\uFEFF' +
        [
          'codigo;nome;telefone na lista antiga;a conferir',
          ...prontas
            .filter((l) => l.pendencias.length > 0)
            .map((l) =>
              [
                codigos.get(l.chave),
                celula(l.nome),
                celula(l.telefoneOriginal),
                celula(l.pendencias.join(', ')),
              ].join(';'),
            ),
        ].join('\r\n'),
      { mode: 0o600 },
    )
    console.log(`Gravado. O que conferir está em ${destino}.\n`)
  } else {
    console.log('Só conferência: nada foi gravado. Para gravar, use -- --gravar.\n')
  }
} catch (erro) {
  if (gravou) {
    console.error(
      `\nOs dizimistas foram gravados, mas a lista do que conferir não foi escrita em ${PASTA}/. ` +
        'Rode o mesmo comando de novo: ele só refaz a lista.\n',
    )
    process.exit(1)
  }
  // A mensagem do Postgres pode citar a linha recusada, com nome e telefone.
  const { code, constraint_name } = erro as { code?: string; constraint_name?: string }
  parar(
    `O banco recusou (${code ?? 'sem código'}${constraint_name ? `, ${constraint_name}` : ''}).`,
  )
} finally {
  await sql.end()
}
