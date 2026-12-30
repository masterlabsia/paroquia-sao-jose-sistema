'use client'

import { useActionState } from 'react'

import { Botao } from '@/componentes/botao'
import { Campo } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { MINIMO_SENHA } from '@/lib/auth/senha'

import { trocarEmail, trocarSenha, type EstadoConta } from './acoes'

function Retorno({ estado }: { estado: EstadoConta }) {
  if (estado.erro) {
    return (
      <p
        role="alert"
        className="rounded-campo bg-vermelho-fraco px-4 py-3 text-apoio text-vermelho"
      >
        {estado.erro}
      </p>
    )
  }
  return estado.ok ? (
    <p role="status" className="rounded-campo bg-verde-fraco px-4 py-3 text-apoio text-verde">
      {estado.ok}
    </p>
  ) : null
}

export function FormularioSenha() {
  const [estado, acao, pendente] = useActionState<EstadoConta, FormData>(trocarSenha, {})

  return (
    <Cartao>
      <form action={acao} className="flex max-w-[400px] flex-col gap-5">
        <h2 className="text-subtitulo text-tinta">Trocar a senha</h2>
        <Campo
          rotulo="Senha atual"
          name="atual"
          type="password"
          autoComplete="current-password"
          required
        />
        <Campo
          rotulo="Senha nova"
          name="nova"
          type="password"
          autoComplete="new-password"
          ajuda={`Pelo menos ${MINIMO_SENHA} caracteres. Três palavras juntas já servem.`}
          required
        />
        <Campo
          rotulo="Repita a senha nova"
          name="repetida"
          type="password"
          autoComplete="new-password"
          required
        />
        <Retorno estado={estado} />
        <Botao type="submit" disabled={pendente} className="self-start">
          {pendente ? 'Trocando a senha…' : 'Trocar a senha'}
        </Botao>
      </form>
    </Cartao>
  )
}

export function FormularioEmail({ atual, pendente }: { atual: string; pendente: string | null }) {
  const [estado, acao, enviando] = useActionState<EstadoConta, FormData>(trocarEmail, {})

  return (
    <Cartao>
      <form action={acao} className="flex max-w-[400px] flex-col gap-5">
        <div>
          <h2 className="text-subtitulo text-tinta">Trocar o e-mail</h2>
          <p className="mt-1 text-apoio break-words text-tinta-fraca">
            Hoje você entra com {atual}.
          </p>
        </div>
        {pendente ? (
          <p className="rounded-campo bg-ambar-fraco px-4 py-3 text-apoio break-words text-ambar">
            Falta confirmar {pendente}. Abra os links que enviamos para o e-mail atual e para o
            novo. Até lá, continue entrando com o atual.
          </p>
        ) : null}
        <Campo
          rotulo="E-mail novo"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={estado.email}
          required
        />
        <Campo
          rotulo="Sua senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
        />
        <Retorno estado={estado} />
        <Botao type="submit" variante="secundario" disabled={enviando} className="self-start">
          {enviando ? 'Enviando os links…' : 'Trocar o e-mail'}
        </Botao>
      </form>
    </Cartao>
  )
}
