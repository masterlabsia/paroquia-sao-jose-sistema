'use client'

import { useCallback, useState, useTransition } from 'react'

import { Botao } from '@/componentes/botao'
import { Cartao } from '@/componentes/cartao'
import { Faixa } from '@/componentes/faixa'
import { ROTULO_PAPEL, type PapelSistema } from '@/lib/auth/papeis'

import { DialogoAutorizacao, type AoAprovarComAutorizacao } from './dialogo-autorizacao'
import {
  podeDecidir,
  podeRegistrarAutorizacao,
  type Operador,
  type ResultadoAcao,
  type UsuarioComAcesso,
} from '../../dominio/acesso'

const DATA = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

export interface FilaPedidosProps {
  usuarios: UsuarioComAcesso[]
  /** Nome de quem pediu, por id. */
  nomes: Record<string, string>
  operador: Operador
  telas: Record<PapelSistema, string[]>
  aoDecidir: (pedidoId: string, decisao: 'aprovado' | 'rejeitado') => Promise<ResultadoAcao>
  aoAprovarComAutorizacao: AoAprovarComAutorizacao
}

export function FilaPedidos({
  usuarios,
  nomes,
  operador,
  telas,
  aoDecidir,
  aoAprovarComAutorizacao,
}: FilaPedidosProps) {
  const [autorizando, setAutorizando] = useState<string | null>(null)
  const [erro, setErro] = useState<string>()
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const fecharMensagem = useCallback(() => setMensagem(null), [])

  const pedidos = usuarios.flatMap((usuario) =>
    usuario.vinculos
      .filter((vinculo) => vinculo.status === 'solicitado')
      .map((vinculo) => ({ usuario, vinculo, papel: vinculo.papel as PapelSistema })),
  )

  const aberto = pedidos.find(({ vinculo }) => vinculo.id === autorizando)

  function decidir(id: string, decisao: 'aprovado' | 'rejeitado') {
    setErro(undefined)
    iniciar(async () => {
      const resultado = await aoDecidir(id, decisao)
      if (resultado.erro) setErro(resultado.erro)
      else setMensagem(decisao === 'aprovado' ? 'Acesso aprovado.' : 'Pedido recusado.')
    })
  }

  return (
    <>
      {pedidos.length > 0 ? (
        <section aria-labelledby="fila-pedidos">
          <h2 id="fila-pedidos" className="mb-3 text-subtitulo text-tinta">
            Aguardando aprovação ({pedidos.length})
          </h2>
          <Cartao className="p-0">
            <ul>
              {pedidos.map(({ usuario, vinculo, papel }) => (
                <li
                  key={vinculo.id}
                  className="flex flex-col gap-3 border-linha px-5 py-4 not-first:border-t md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <p className="text-corpo font-medium text-tinta">
                      {usuario.nome}: {ROTULO_PAPEL[papel]}
                    </p>
                    <p className="text-apoio text-tinta-fraca">
                      Vai ver: {telas[papel].join(', ')}
                    </p>
                    <p className="text-micro text-tinta-fraca">
                      Pedido por {nomes[vinculo.solicitadoPor] ?? 'conta removida'} em{' '}
                      {DATA.format(new Date(vinculo.solicitadoEm))}
                      {vinculo.motivo ? `. Motivo: ${vinculo.motivo}` : ''}
                    </p>
                  </div>
                  {podeDecidir(vinculo, operador) ? (
                    <div className="flex shrink-0 gap-2">
                      <Botao
                        variante="discreto"
                        disabled={pendente}
                        aria-label={`Recusar ${ROTULO_PAPEL[papel]} para ${usuario.nome}`}
                        onClick={() => decidir(vinculo.id, 'rejeitado')}
                      >
                        Recusar
                      </Botao>
                      <Botao
                        variante="secundario"
                        disabled={pendente}
                        aria-label={`Aprovar ${ROTULO_PAPEL[papel]} para ${usuario.nome}`}
                        onClick={() => decidir(vinculo.id, 'aprovado')}
                      >
                        Aprovar
                      </Botao>
                    </div>
                  ) : podeRegistrarAutorizacao(usuario.id, papel, operador) ? (
                    <Botao
                      variante="secundario"
                      className="shrink-0"
                      aria-label={`Registrar autorização e aprovar ${ROTULO_PAPEL[papel]} para ${usuario.nome}`}
                      onClick={() => setAutorizando(vinculo.id)}
                    >
                      O pároco já autorizou…
                    </Botao>
                  ) : (
                    <p className="shrink-0 text-micro text-tinta-fraca">
                      {operador.aprova
                        ? 'Você pediu; outra pessoa aprova'
                        : 'Quem aprova é o pároco'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Cartao>
        </section>
      ) : null}
      {erro ? (
        <p
          role="alert"
          className="rounded-campo bg-vermelho-fraco px-4 py-3 text-apoio text-vermelho"
        >
          {erro}
        </p>
      ) : null}
      {aberto ? (
        <DialogoAutorizacao
          usuario={aberto.usuario}
          papeis={[aberto.papel]}
          nomes={ROTULO_PAPEL[aberto.papel]}
          aoAprovar={aoAprovarComAutorizacao}
          aoConcluir={() => {
            setAutorizando(null)
            setMensagem('Acesso aprovado.')
          }}
          aoFechar={() => setAutorizando(null)}
        />
      ) : null}
      <Faixa mensagem={mensagem} aoFechar={fecharMensagem} />
    </>
  )
}
