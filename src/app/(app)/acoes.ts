'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { exigirPapel } from '@/lib/auth/guards'
import { criarClienteServidor } from '@/lib/supabase/server'
import { COOKIE_TEMA, lerTema } from '@/lib/tema'

export async function sair() {
  const supabase = await criarClienteServidor()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function alternarTema() {
  // Sem papel exigido, só sessão: a conta sem papel também escolhe o tema.
  await exigirPapel()

  const jarra = await cookies()
  const atual = lerTema(jarra.get(COOKIE_TEMA)?.value)
  jarra.set(COOKIE_TEMA, atual === 'claro' ? 'escuro' : 'claro', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  })
}
