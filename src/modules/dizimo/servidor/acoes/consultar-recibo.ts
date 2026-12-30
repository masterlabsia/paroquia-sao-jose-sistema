import 'server-only'

import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'

import { exigirPapel } from '@/lib/auth/guards'
import { ehUuid } from '@/lib/uuid'

import { COOKIE_PAPEL, lerPapel, type Recibo } from '../../dominio/recibo'
import { enderecoDoPeriodo, periodoDasDatas } from '../../dominio/periodo'
import { exigirLeituraDeLotes } from '../acesso-lotes'
import { buscarRecibo } from '../dados/recibos'
import { LEEM_LOTES } from '../papeis'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.
export async function consultarRecibo(id: string) {
  const papeis = await exigirPapel(...LEEM_LOTES)
  await exigirLeituraDeLotes(papeis)
  const recibo = ehUuid(id) ? await buscarRecibo(id) : null
  // "Não existe" e "não é para o seu papel" são a mesma resposta.
  if (!recibo) notFound()
  return {
    recibo,
    papel: lerPapel((await cookies()).get(COOKIE_PAPEL)?.value),
    voltar: voltarDe(recibo),
  }
}

function voltarDe({ lote, conteudo: c }: Recibo): { href: string; para: string } {
  if (lote) return { href: `/dizimo/lotes/${lote}`, para: 'o lote' }
  const periodo = c.modelo === 'extrato_periodo' ? periodoDasDatas(c.inicio, c.fim) : null
  return periodo
    ? { href: enderecoDoPeriodo(periodo), para: 'a prestação de contas' }
    : { href: '/dizimo', para: 'Dízimo' }
}
