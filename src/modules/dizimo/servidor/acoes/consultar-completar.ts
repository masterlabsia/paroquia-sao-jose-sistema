import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'

import { fraseDoQueFalta, lerFalta, listarACompletar } from '../../dominio/completar'
import { buscarAtivos } from '../dados/completar'
import { ESCREVEM_CADASTRO } from '../papeis'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.

/** Os cadastros a completar (DIZ-003-R04). O Pároco lê o cadastro, mas não o altera. */
export async function consultarACompletar(endereco: { falta?: unknown; pagina?: unknown }) {
  await exigirPapel(...ESCREVEM_CADASTRO)
  const falta = lerFalta(endereco.falta)
  const lista = listarACompletar(await buscarAtivos(), { falta, pagina: endereco.pagina })
  return {
    ...lista,
    falta,
    // À tela vai a frase, e não os dados que a formaram.
    pessoas: lista.pessoas.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nome: p.nome,
      frase: fraseDoQueFalta(p),
    })),
  }
}
