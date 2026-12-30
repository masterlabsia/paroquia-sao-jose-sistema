import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { hojeNaParoquia } from '@/lib/hoje'

import { agruparAniversarios, mesesDoPainel } from '../../dominio/aniversario'
import { buscarAniversariantes } from '../dados/aniversarios'
import { LEEM_CADASTRO } from '../papeis'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

/** Hoje, esta semana e o resto do mês (DIZ-001-R01). */
export async function consultarAniversariosDoPainel() {
  await exigirPapel(...LEEM_CADASTRO)
  const hoje = hojeNaParoquia()
  return agruparAniversarios(await buscarAniversariantes(mesesDoPainel(hoje)), hoje)
}
