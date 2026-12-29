import 'server-only'

import { notFound } from 'next/navigation'

import { exigirPapel } from '@/lib/auth/guards'

import type { DadosDaParoquia } from '../../dominio/paroquia'
import { buscarParoquia } from '../dados/paroquia'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.
export async function consultarParoquia(): Promise<{
  dados: DadosDaParoquia
  decide: boolean
}> {
  const papeis = await exigirPapel('paroco', 'admin')
  const paroquia = await buscarParoquia()
  if (!paroquia) notFound()
  const { pix, whatsapp } = paroquia.contato
  return {
    dados: {
      pix: Array.isArray(pix) ? pix.filter((c) => typeof c === 'string') : [],
      whatsapp: typeof whatsapp === 'string' ? whatsapp : '',
      secretariaRegistra: paroquia.secretariaRegistra,
      reciboCabecalho: paroquia.reciboCabecalho,
      reciboMensagem: paroquia.reciboMensagem,
    },
    // A chave da Secretaria é só do pároco, e o banco recusa os demais.
    decide: papeis.includes('paroco'),
  }
}
