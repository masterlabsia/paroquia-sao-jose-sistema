'use server'

import { revalidatePath } from 'next/cache'

import { exigirPapel } from '@/lib/auth/guards'
import { hojeNaParoquia } from '@/lib/hoje'
import { criarClienteServidor } from '@/lib/supabase/server'
import { mesesAoRedor } from '@/modules/dizimo/dominio/competencia'

import {
  LIMITE_CABECALHO,
  LIMITE_MENSAGEM,
  LIMITE_PIX,
  LIMITE_WHATSAPP,
  type ResultadoParoquia,
} from '../../dominio/paroquia'
import { buscarParoquia } from '../dados/paroquia'

const FALHOU: ResultadoParoquia = {
  erro: 'Não foi possível salvar. Tente de novo em alguns instantes.',
}
const texto = (valor: unknown, limite: number) =>
  typeof valor === 'string' ? valor.trim().slice(0, limite) : ''

export async function salvarDadosPix(
  chaves: string[],
  whatsapp: string,
): Promise<ResultadoParoquia> {
  await exigirPapel('paroco', 'admin')
  if (!Array.isArray(chaves)) return FALHOU
  const pix = [...new Set(chaves.slice(0, 2).map((c) => texto(c, LIMITE_PIX)))].filter(Boolean)

  const paroquia = await buscarParoquia()
  if (!paroquia) return FALHOU
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('paroquia')
    // O resto do contato (telefone, e-mail) fica como está.
    .update({
      contato: { ...paroquia.contato, pix, whatsapp: texto(whatsapp, LIMITE_WHATSAPP) || null },
    })
    .eq('id', paroquia.id)
    .select('id')
  if (error || data.length === 0) {
    console.error('salvar-dados-pix:', error?.code)
    return FALHOU
  }
  revalidatePath('/', 'layout')
  return {}
}

/** Vale para os próximos: recibo já emitido fica como saiu. */
export async function salvarTextosDoRecibo(
  cabecalho: string,
  mensagem: string,
): Promise<ResultadoParoquia> {
  await exigirPapel('paroco', 'admin')
  const paroquia = await buscarParoquia()
  if (!paroquia) return FALHOU
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('paroquia')
    .update({
      recibo_cabecalho: texto(cabecalho, LIMITE_CABECALHO) || null,
      recibo_mensagem: texto(mensagem, LIMITE_MENSAGEM) || null,
    })
    .eq('id', paroquia.id)
    .select('id')
  if (error || data.length === 0) {
    console.error('salvar-textos-recibo:', error?.code)
    return FALHOU
  }
  revalidatePath('/admin/paroquia')
  return {}
}

/** M30. Só o pároco: um trigger recusa os demais, inclusive a administração. */
export async function mudarChaveDaSecretaria(ligada: boolean): Promise<ResultadoParoquia> {
  await exigirPapel('paroco')
  if (typeof ligada !== 'boolean') return FALHOU
  const paroquia = await buscarParoquia()
  if (!paroquia) return FALHOU
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('paroquia')
    .update({ secretaria_registra_dizimo: ligada })
    .eq('id', paroquia.id)
    .select('id')
  if (error || data.length === 0) {
    console.error('mudar-chave-secretaria:', error?.code)
    return FALHOU
  }
  revalidatePath('/', 'layout')
  return {}
}

/** DIZ-003-R01. Muda a conta de quem aparece no acompanhamento. */
export async function salvarInicioDoUso(mes: string): Promise<ResultadoParoquia> {
  await exigirPapel('paroco', 'admin')
  const paroquia = await buscarParoquia()
  if (!paroquia) return FALHOU
  if (!mesesAoRedor(hojeNaParoquia(), paroquia.inicioDoUso).includes(mes)) {
    return { erro: 'Escolha o mês.' }
  }
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('paroquia')
    .update({ dizimo_inicio_do_uso: mes })
    .eq('id', paroquia.id)
    .select('id')
  if (error || data.length === 0) {
    console.error('salvar-inicio-do-uso:', error?.code)
    return FALHOU
  }
  revalidatePath('/', 'layout')
  return {}
}
