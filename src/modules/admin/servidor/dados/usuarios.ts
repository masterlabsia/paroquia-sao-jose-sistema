import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

import type { UsuarioComAcesso } from '../../dominio/acesso'

/** Caminho A: a RLS e o filtro de `usuarios_do_sistema()` decidem o que volta. */
export async function buscarUsuarios(): Promise<UsuarioComAcesso[]> {
  const supabase = await criarClienteServidor()
  const [contas, papeis] = await Promise.all([
    supabase.rpc('usuarios_do_sistema'),
    supabase
      .from('usuario_papel')
      .select(
        'id, auth_user_id, papel, status, solicitado_por, solicitado_em, motivo, aprovado_por, autorizado_em, autorizacao',
      )
      .in('status', ['solicitado', 'aprovado'])
      .order('solicitado_em'),
  ])

  // Lista vazia por erro pareceria "ninguém tem acesso".
  const erro = contas.error ?? papeis.error
  if (erro) throw new Error(`Não foi possível carregar os usuários: ${erro.message}`)

  return (contas.data ?? []).map((conta) => ({
    id: conta.id,
    nome: conta.nome ?? conta.email,
    email: conta.email,
    vinculos: (papeis.data ?? [])
      .filter((linha) => linha.auth_user_id === conta.id)
      .map((linha) => ({
        id: linha.id,
        papel: linha.papel,
        status: linha.status === 'aprovado' ? 'aprovado' : 'solicitado',
        solicitadoPor: linha.solicitado_por,
        solicitadoEm: linha.solicitado_em,
        motivo: linha.motivo,
        autorizacao:
          linha.autorizacao && linha.autorizado_em && linha.aprovado_por
            ? {
                data: linha.autorizado_em,
                como: linha.autorizacao,
                registradaPor: linha.aprovado_por,
              }
            : null,
      })),
  }))
}
