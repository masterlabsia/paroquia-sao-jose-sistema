'use client'

import { useActionState } from 'react'

import { Botao } from '@/componentes/botao'
import { Campo } from '@/componentes/campo'

import { entrar, type EstadoLogin } from './acoes'

export function FormularioLogin({
  proximo,
  avisoInatividade,
}: {
  proximo: string
  avisoInatividade: boolean
}) {
  const [estado, acao, pendente] = useActionState<EstadoLogin, FormData>(entrar, {})

  return (
    <form action={acao} className="flex w-full max-w-[360px] flex-col gap-5">
      <div>
        <h1 className="text-titulo text-tinta">Entrar</h1>
        {/* "Não há cadastro aberto" é texto do design system e é fácil de
            esquecer. O banco concorda: [auth] enable_signup = false. */}
        <p className="mt-2 text-apoio text-tinta-fraca">
          O acesso é concedido pela secretaria. Não há cadastro aberto.
        </p>
      </div>

      {avisoInatividade ? (
        <p role="status" className="rounded-campo bg-ambar-fraco px-4 py-3 text-apoio text-ambar">
          Sua sessão expirou por inatividade. Entre novamente para continuar.
        </p>
      ) : null}

      <input type="hidden" name="proximo" value={proximo} />

      <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />

      {estado.erro ? (
        <p
          role="alert"
          className="rounded-campo bg-vermelho-fraco px-4 py-3 text-apoio text-vermelho"
        >
          {estado.erro}
        </p>
      ) : null}

      <Botao type="submit" disabled={pendente}>
        {pendente ? 'Entrando…' : 'Entrar'}
      </Botao>
    </form>
  )
}
