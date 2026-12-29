'use server'

import { revalidatePath } from 'next/cache'

import { exigirPapel } from '@/lib/auth/guards'
import { PAPEIS, type PapelSistema } from '@/lib/auth/papeis'
import { obterUsuario } from '@/lib/auth/sessao'
import { criarClienteServidor } from '@/lib/supabase/server'

import { MINIMO_JUSTIFICATIVA, justificativaValida, type ResultadoAcao } from '../../dominio/acesso'

// Os argumentos vêm do navegador: o tipo do TypeScript não vale nada aqui.
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const INVALIDO: ResultadoAcao = { erro: 'Pedido inválido. Recarregue a página e tente de novo.' }
const DESATUALIZADO: ResultadoAcao = {
  erro: 'O acesso mudou enquanto a tela estava aberta. Recarregue a página e confira.',
}

function lerPapeis(valor: unknown): PapelSistema[] | null {
  if (!Array.isArray(valor) || valor.length === 0) return null
  const unicos = [...new Set(valor)]
  return unicos.every((papel) => PAPEIS.includes(papel)) ? unicos : null
}

const ehUuid = (valor: unknown): valor is string => typeof valor === 'string' && UUID.test(valor)

function traduzir(erro: { code?: string; message: string }): ResultadoAcao {
  switch (erro.code) {
    case '23505':
      return DESATUALIZADO
    case '23514':
      return { erro: 'Quem pediu o papel não pode aprovar. Outra pessoa precisa decidir.' }
    case 'PS001':
      return {
        erro: 'Esta é a única pessoa com este papel. Aprove outra antes de retirar o acesso dela.',
      }
    default:
      console.error('alterar-acesso:', erro.code, erro.message)
      return { erro: 'Não foi possível salvar. Tente de novo em alguns instantes.' }
  }
}

/** Administração pede. Nada é liberado até o pároco aprovar. */
export async function pedirPapeis(
  usuarioId: string,
  papeis: string[],
  motivo: string,
): Promise<ResultadoAcao> {
  await exigirPapel('admin')
  const pedidos = lerPapeis(papeis)
  if (!ehUuid(usuarioId) || !pedidos || typeof motivo !== 'string') return INVALIDO

  const solicitante = await obterUsuario()
  const supabase = await criarClienteServidor()
  const { error } = await supabase.from('usuario_papel').insert(
    pedidos.map((papel) => ({
      auth_user_id: usuarioId,
      papel,
      solicitado_por: solicitante!.id,
      motivo: motivo.trim().slice(0, 500) || null,
    })),
  )
  if (error) return traduzir(error)

  revalidatePath('/admin', 'layout')
  return {}
}

/** Pároco decide. Autoria e data são carimbadas pelo banco, não por aqui. */
export async function decidirPedido(
  pedidoId: string,
  decisao: 'aprovado' | 'rejeitado',
): Promise<ResultadoAcao> {
  await exigirPapel('paroco')
  if (!ehUuid(pedidoId) || !['aprovado', 'rejeitado'].includes(decisao)) return INVALIDO

  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('usuario_papel')
    .update({ status: decisao })
    .eq('id', pedidoId)
    .eq('status', 'solicitado')
    .select('id')
  if (error) return traduzir(error)
  if (data.length === 0) return DESATUALIZADO

  revalidatePath('/admin', 'layout')
  return {}
}

export async function retirarPapeis(
  usuarioId: string,
  papeis: string[],
  justificativa: string,
): Promise<ResultadoAcao> {
  await exigirPapel('paroco')
  const retirados = lerPapeis(papeis)
  if (!ehUuid(usuarioId) || !retirados || typeof justificativa !== 'string') return INVALIDO
  if (!justificativaValida(justificativa)) {
    return { erro: `Escreva o motivo com pelo menos ${MINIMO_JUSTIFICATIVA} letras.` }
  }

  const supabase = await criarClienteServidor()
  // Um comando só: ou saem todos os papéis marcados, ou nenhum.
  const { data, error } = await supabase
    .from('usuario_papel')
    .update({ status: 'revogado', motivo: justificativa.trim().slice(0, 500) })
    .eq('auth_user_id', usuarioId)
    .eq('status', 'aprovado')
    .in('papel', retirados)
    .select('id')
  if (error) return traduzir(error)
  if (data.length === 0) return DESATUALIZADO

  revalidatePath('/admin', 'layout')
  return {}
}
