'use server'

import { revalidatePath } from 'next/cache'

import { conferirSenha } from '@/lib/auth/conferir-senha'
import { exigirPapel } from '@/lib/auth/guards'
import { problemaDaSenha } from '@/lib/auth/senha'
import { obterUsuario } from '@/lib/auth/sessao'
import { criarClienteServidor } from '@/lib/supabase/server'

export interface EstadoConta {
  erro?: string
  ok?: string
  /** O que foi digitado: o React limpa o formulário depois da ação. */
  email?: string
}

const SENHA_NAO_CONFERE = {
  errada: 'A senha atual está incorreta.',
  falhou: 'Não foi possível conferir a senha agora. Espere alguns minutos e tente de novo.',
} as const

const texto = (dados: FormData, campo: string) => {
  const valor = dados.get(campo)
  return typeof valor === 'string' ? valor : ''
}

function traduzir(erro: { code?: string; message: string }): string {
  switch (erro.code) {
    case 'same_password':
      return 'A senha nova precisa ser diferente da atual.'
    case 'weak_password':
      return 'Esta senha é fácil de adivinhar. Escolha outra.'
    case 'email_exists':
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Não é possível usar este e-mail. Confira o que digitou ou use outro.'
    case 'email_address_not_authorized':
      return 'O sistema ainda não consegue enviar o e-mail de confirmação. Fale com a administração.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
    default:
      console.error('conta:', erro.code, erro.message)
      return 'Não foi possível salvar. Tente de novo em alguns instantes.'
  }
}

export async function trocarSenha(_anterior: EstadoConta, dados: FormData): Promise<EstadoConta> {
  // Sem papel exigido, só sessão: quem ainda não tem papel também troca a senha.
  await exigirPapel()
  const atual = texto(dados, 'atual')
  const nova = texto(dados, 'nova')

  const problema = problemaDaSenha(atual, nova, texto(dados, 'repetida'))
  if (problema) return { erro: problema }

  const usuario = await obterUsuario()
  const conferida = await conferirSenha(usuario!.email!, atual)
  if (conferida !== 'certa') return { erro: SENHA_NAO_CONFERE[conferida] }

  // O Supabase encerra as outras sessões da conta e mantém esta.
  const supabase = await criarClienteServidor()
  const { error } = await supabase.auth.updateUser({ password: nova, current_password: atual })
  if (error) return { erro: traduzir(error) }

  return { ok: 'Senha trocada. Nos outros aparelhos, será preciso entrar de novo.' }
}

/** Só pede a troca: o e-mail muda quando os links de confirmação forem abertos. */
export async function trocarEmail(_anterior: EstadoConta, dados: FormData): Promise<EstadoConta> {
  await exigirPapel()
  const email = texto(dados, 'email').trim().toLowerCase()
  const usuario = await obterUsuario()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { email, erro: 'Escreva um e-mail completo, como nome@exemplo.com.' }
  }
  if (email === usuario!.email) return { email, erro: 'Este já é o e-mail da sua conta.' }

  const conferida = await conferirSenha(usuario!.email!, texto(dados, 'senha'))
  if (conferida !== 'certa') return { email, erro: SENHA_NAO_CONFERE[conferida] }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.auth.updateUser({ email })
  if (error) return { email, erro: traduzir(error) }

  revalidatePath('/conta')
  return { ok: 'Enviamos os links de confirmação.' }
}
