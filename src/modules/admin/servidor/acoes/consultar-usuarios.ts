import 'server-only'

import { exigirPapel } from '@/lib/auth/guards'
import { obterUsuario } from '@/lib/auth/sessao'

import type { Operador, UsuarioComAcesso } from '../../dominio/acesso'
import { buscarUsuarios } from '../dados/usuarios'

// Leitura para RSC, sem 'use server': com a diretiva viraria endpoint público.
export async function consultarUsuarios(): Promise<{
  operador: Operador
  usuarios: UsuarioComAcesso[]
}> {
  const papeis = await exigirPapel('paroco', 'admin')
  const usuario = await obterUsuario()

  return {
    operador: {
      id: usuario!.id,
      pede: papeis.includes('admin'),
      aprova: papeis.includes('paroco'),
    },
    usuarios: await buscarUsuarios(),
  }
}
