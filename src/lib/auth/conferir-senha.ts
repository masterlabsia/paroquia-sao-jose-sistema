import 'server-only'

import { createClient } from '@supabase/supabase-js'

/**
 * Confere a senha de quem já está logado, antes de trocar senha ou e-mail: uma
 * tela esquecida aberta não pode virar roubo de conta.
 *
 * Cliente à parte, sem cookie: a sessão que a conferência abre é descartada, e a
 * de quem está usando não muda.
 */
export async function conferirSenha(
  email: string,
  senha: string,
): Promise<'certa' | 'errada' | 'falhou'> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
  if (error) {
    if (error.code === 'invalid_credentials') return 'errada'
    console.error('conferir-senha:', error.code, error.message)
    return 'falhou'
  }
  await supabase.auth.signOut({ scope: 'local' })
  return 'certa'
}
