'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { registrarAuditoria } from '@/lib/audit/registrar'
import { destinoInterno } from '@/lib/auth/destino'
import { COOKIE_ATIVIDADE, OPCOES_CARIMBO } from '@/lib/auth/inatividade'
import { criarClienteServidor } from '@/lib/supabase/server'

export interface EstadoLogin {
  erro?: string
}

export async function entrar(_anterior: EstadoLogin, dados: FormData): Promise<EstadoLogin> {
  const email = String(dados.get('email') ?? '').trim()
  const senha = String(dados.get('senha') ?? '')

  if (!email || !senha) {
    return { erro: 'Informe e-mail e senha.' }
  }

  const supabase = await criarClienteServidor()
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha })

  if (error) {
    // Mensagem ÚNICA nos dois casos — e-mail inexistente e senha errada. Dizer
    // qual dos dois falhou transforma a tela de login em oráculo de quem tem
    // conta na paróquia (plano §3.6).
    //
    // PENDENTE: `login_falha` com HASH do e-mail e bloqueio progressivo por
    // janela de 15 minutos. Exige RPC `security definer` chamável por anon, que
    // não existe ainda — `audit_registrar` recusa sessão nula de propósito.
    // A ação já está na constraint de `audit_log`, esperando essa RPC.
    return { erro: 'E-mail ou senha incorretos.' }
  }

  await registrarAuditoria({ acao: 'login', entidade: 'sessao' })

  // Carimba já aqui: o redirect de uma server action chega pronto ao navegador e
  // não leva o carimbo do proxy. Quem entrasse e largasse a aba aberta não
  // expiraria nunca.
  const jarra = await cookies()
  jarra.set(COOKIE_ATIVIDADE, String(Date.now()), OPCOES_CARIMBO)

  redirect(destinoInterno(dados.get('proximo')))
}
