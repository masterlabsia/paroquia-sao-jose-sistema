import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { obterUsuario } from '@/lib/auth/sessao'
import { hojeNaParoquia } from '@/lib/hoje'

import { lerAno, mesesDoAno } from '../../dominio/resumo'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

/** Caminho B: o Conselho não lê lote nem contribuição, só esta soma (DIZ-002-R06). */
export async function consultarResumoDoConselho(anoDoEndereco: unknown) {
  await exigirPapel('conselho_economico')
  const usuario = await obterUsuario()
  const hoje = hojeNaParoquia()
  const ano = lerAno(anoDoEndereco, hoje)
  // Só aqui, e não no topo: sem `DATABASE_URL_ADMIN` o módulo lança ao carregar, e o
  // build e a entrada do Dízimo dos outros papéis cairiam junto.
  const { adminQuery_resumoDizimo } = await import('@/lib/db/admin/consultas')
  const linhas = await adminQuery_resumoDizimo(usuario!.id, ano)
  return {
    ano,
    meses: mesesDoAno(
      ano,
      linhas.map((linha) => ({ ...linha, total: Number(linha.total) })),
      hoje,
    ),
    /** Não há o que ver no ano que ainda não chegou. */
    ultimo: ano === lerAno(undefined, hoje),
  }
}
