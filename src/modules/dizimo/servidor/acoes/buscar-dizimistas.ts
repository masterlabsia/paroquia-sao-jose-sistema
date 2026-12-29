'use server'

import { exigirPapel } from '@/lib/auth/guards'
import { ehUuid } from '@/lib/uuid'
import { lerTelefone } from '@/modules/pessoas/dominio/telefone'

import type { ItemDizimista, Parecido } from '../../dominio/cadastro'
import { buscarPagina, buscarPorNomeOuTelefone } from '../dados/dizimistas'
import { ESCREVEM_CADASTRO, LEEM_CADASTRO } from '../papeis'

const texto = (valor: unknown) => (typeof valor === 'string' ? valor.slice(0, 150) : '')

/** A busca é ação, e não endereço: nome é dado pessoal e não vai para a URL. */
export async function buscarDizimistas(
  termo: string,
  inicio: number,
): Promise<{ itens: ItemDizimista[]; total: number }> {
  await exigirPapel(...LEEM_CADASTRO)
  const posicao = Number.isInteger(inicio) && inicio >= 0 && inicio < 1_000_000 ? inicio : 0
  return buscarPagina(texto(termo), posicao)
}

/** Quem já existe com este nome ou telefone, antes de criar outro. */
export async function buscarParecidos(
  nome: string,
  telefone: string,
  ignorar?: string,
): Promise<Parecido[]> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  const { nomes, telefones } = await buscarPorNomeOuTelefone(
    texto(nome),
    lerTelefone(texto(telefone)).telefone,
  )
  const achados = new Map<string, Parecido>()
  for (const item of nomes) achados.set(item.id, { ...item, motivo: 'nome' })
  for (const item of telefones) {
    if (!achados.has(item.id)) achados.set(item.id, { ...item, motivo: 'telefone' })
  }
  if (ehUuid(ignorar)) achados.delete(ignorar)
  return [...achados.values()]
}
