'use client'

import { useCallback, useState, useTransition } from 'react'

import { Botao } from '@/componentes/botao'
import { CaixaSelecao } from '@/componentes/caixa-selecao'
import { Campo } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { Faixa } from '@/componentes/faixa'
import { Pilula } from '@/componentes/pilula'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog'
import { PAPEIS, ROTULO_PAPEL, type PapelSistema } from '@/lib/auth/papeis'

import { DialogoAutorizacao, type AoAprovarComAutorizacao } from './dialogo-autorizacao'
import {
  MINIMO_JUSTIFICATIVA,
  justificativaValida,
  papeisDepois,
  podeAlterar,
  podeRegistrarAutorizacao,
  situacaoDoPapel,
  type Operador,
  type ResultadoAcao,
  type UsuarioComAcesso,
} from '../../dominio/acesso'

export interface EditorAcessoProps {
  usuario: UsuarioComAcesso
  operador: Operador
  /** Nome de cada conta, por id. */
  nomesDasContas: Record<string, string>
  /** Telas que cada papel libera, na ordem do menu. */
  telas: Record<PapelSistema, string[]>
  aoPedir: (usuarioId: string, papeis: string[], motivo: string) => Promise<ResultadoAcao>
  aoRetirar: (usuarioId: string, papeis: string[], motivo: string) => Promise<ResultadoAcao>
  aoAprovarComAutorizacao: AoAprovarComAutorizacao
}

export function EditorAcesso({
  usuario,
  operador,
  nomesDasContas,
  telas,
  aoPedir,
  aoRetirar,
  aoAprovarComAutorizacao,
}: EditorAcessoProps) {
  // Só o que mudou em relação ao servidor. Quando a página revalida, o estado
  // novo aparece sem precisar sincronizar cópia.
  const [alterados, setAlterados] = useState<ReadonlySet<string>>(new Set())
  const [motivo, setMotivo] = useState('')
  const [justificativa, setJustificativa] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [autorizando, setAutorizando] = useState(false)
  const [erro, setErro] = useState<string>()
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const fecharMensagem = useCallback(() => setMensagem(null), [])

  const situacao = (papel: string) => situacaoDoPapel(usuario.vinculos, papel)
  const novos = PAPEIS.filter((p) => alterados.has(p) && situacao(p) === 'sem')
  const retirados = PAPEIS.filter((p) => alterados.has(p) && situacao(p) === 'aprovado')
  const nomes = (papeis: readonly PapelSistema[]) => papeis.map((p) => ROTULO_PAPEL[p]).join(', ')

  const autorizados = usuario.vinculos.flatMap(({ papel, autorizacao }) =>
    autorizacao ? [{ papel: papel as PapelSistema, ...autorizacao }] : [],
  )

  const telasDe = (papeis: readonly string[]) => [
    ...new Set(PAPEIS.filter((p) => papeis.includes(p)).flatMap((p) => telas[p])),
  ]
  const hoje = telasDe(papeisDepois(usuario.vinculos, new Set()))
  const depois = telasDe(papeisDepois(usuario.vinculos, alterados))

  function alternar(papel: string) {
    setErro(undefined)
    setAlterados((antes) => {
      const agora = new Set(antes)
      if (!agora.delete(papel)) agora.add(papel)
      return agora
    })
  }

  function concluir(feitos: readonly string[], ok: string) {
    setAlterados((antes) => new Set([...antes].filter((p) => !feitos.includes(p))))
    setMotivo('')
    setJustificativa('')
    setConfirmando(false)
    setAutorizando(false)
    setMensagem(ok)
  }

  function executar(acao: () => Promise<ResultadoAcao>, feitos: readonly string[], ok: string) {
    setErro(undefined)
    iniciar(async () => {
      const resultado = await acao()
      if (resultado.erro) {
        setErro(resultado.erro)
        return
      }
      concluir(feitos, ok)
    })
  }

  const alerta = erro ? (
    <p role="alert" className="rounded-campo bg-vermelho-fraco px-4 py-3 text-apoio text-vermelho">
      {erro}
    </p>
  ) : null

  return (
    <div className="flex flex-col gap-6">
      <Cartao className="p-0">
        <fieldset disabled={pendente}>
          <legend className="sr-only">Papéis de {usuario.nome}</legend>
          <div className="px-5 py-4">
            <h2 className="text-subtitulo text-tinta">O que esta pessoa pode ver</h2>
            <p className="mt-1 text-apoio text-tinta-fraca">
              {operador.pede
                ? 'Marque os papéis da pessoa. Cada um libera as telas escritas abaixo dele, depois de aprovado.'
                : 'Desmarque para retirar o acesso. Papel novo é pedido pela administração.'}
            </p>
          </div>
          <ul>
            {PAPEIS.map((papel) => {
              const atual = situacao(papel)
              const marcado = (atual !== 'sem') !== alterados.has(papel)
              return (
                <li key={papel} className="border-t border-linha">
                  <CaixaSelecao
                    rotulo={ROTULO_PAPEL[papel]}
                    descricao={`Vê: ${telas[papel].join(', ')}`}
                    checked={marcado}
                    disabled={!podeAlterar(atual, operador)}
                    onChange={() => alternar(papel)}
                    complemento={
                      atual === 'aguardando' ? (
                        <Pilula>Aguardando</Pilula>
                      ) : atual === 'aprovado' && !operador.aprova ? (
                        <span className="text-micro text-tinta-fraca">Só o pároco retira</span>
                      ) : null
                    }
                  />
                </li>
              )
            })}
          </ul>
        </fieldset>
      </Cartao>

      <Cartao aria-live="polite">
        <h2 className="text-subtitulo text-tinta">Resumo</h2>
        <p className="mt-2 text-apoio text-tinta-fraca">
          <span className="font-medium text-tinta">Hoje vê: </span>
          {hoje.join(', ') || 'nenhuma tela além do Painel'}.
        </p>
        {alterados.size > 0 ? (
          <p className="mt-1 text-apoio text-tinta-fraca">
            <span className="font-medium text-tinta">Com as mudanças: </span>
            {depois.join(', ') || 'nenhuma tela além do Painel'}.
          </p>
        ) : null}
      </Cartao>

      {autorizados.length > 0 ? (
        <Cartao>
          <h2 className="text-subtitulo text-tinta">Autorizações do pároco registradas</h2>
          <ul className="mt-2 flex flex-col gap-3">
            {autorizados.map(({ papel, data, como, registradaPor }) => (
              <li key={papel} className="text-apoio text-tinta-fraca">
                <span className="font-medium text-tinta">{ROTULO_PAPEL[papel]}: </span>
                autorizado em {data.split('-').reverse().join('/')}. {como}
                <span className="block text-micro">
                  Registrado por {nomesDasContas[registradaPor] ?? 'conta removida'}
                </span>
              </li>
            ))}
          </ul>
        </Cartao>
      ) : null}

      {confirmando ? null : alerta}

      {novos.length > 0 ? (
        <form
          className="flex max-w-[560px] flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault()
            executar(
              () => aoPedir(usuario.id, novos, motivo),
              novos,
              'Pedido enviado. O acesso vale depois que o pároco aprovar.',
            )
          }}
        >
          <Campo
            rotulo="Motivo (opcional)"
            value={motivo}
            maxLength={500}
            onChange={(evento) => setMotivo(evento.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Botao type="submit" disabled={pendente}>
              {pendente ? 'Pedindo aprovação…' : `Pedir aprovação: ${nomes(novos)}`}
            </Botao>
            {novos.every((papel) => podeRegistrarAutorizacao(usuario.id, papel, operador)) ? (
              <Botao variante="secundario" disabled={pendente} onClick={() => setAutorizando(true)}>
                O pároco já autorizou…
              </Botao>
            ) : null}
          </div>
        </form>
      ) : null}

      {retirados.length > 0 ? (
        <Botao
          variante="perigo"
          className="self-start"
          onClick={() => {
            setErro(undefined)
            setConfirmando(true)
          }}
        >
          Retirar acesso: {nomes(retirados)}…
        </Botao>
      ) : null}

      {autorizando ? (
        <DialogoAutorizacao
          usuario={usuario}
          papeis={novos}
          nomes={nomes(novos)}
          aoAprovar={aoAprovarComAutorizacao}
          aoConcluir={() => concluir(novos, 'Acesso aprovado.')}
          aoFechar={() => setAutorizando(false)}
        />
      ) : null}

      <Dialog open={confirmando} onOpenChange={setConfirmando}>
        <DialogContent
          onEscapeKeyDown={(evento) => evento.preventDefault()}
          onInteractOutside={(evento) => evento.preventDefault()}
        >
          <form
            className="flex flex-col gap-5"
            onSubmit={(evento) => {
              evento.preventDefault()
              executar(
                () => aoRetirar(usuario.id, retirados, justificativa),
                retirados,
                'Acesso retirado.',
              )
            }}
          >
            <DialogHeader>
              <DialogTitle>Retirar acesso de {usuario.nome}</DialogTitle>
              <DialogDescription>
                Deixa de ser: {nomes(retirados)}. Vale na próxima tela que a pessoa abrir. Fica
                registrado que foi você quem retirou.
              </DialogDescription>
            </DialogHeader>
            <Campo
              rotulo="Motivo"
              value={justificativa}
              maxLength={500}
              required
              autoComplete="off"
              onChange={(evento) => setJustificativa(evento.target.value)}
            />
            {justificativaValida(justificativa) ? null : (
              <p className="text-micro text-tinta-fraca">
                Escreva pelo menos {MINIMO_JUSTIFICATIVA} letras para liberar o botão.
              </p>
            )}
            {alerta}
            <DialogFooter>
              <Botao variante="discreto" onClick={() => setConfirmando(false)}>
                Cancelar
              </Botao>
              <Botao
                type="submit"
                variante="perigo"
                disabled={pendente || !justificativaValida(justificativa)}
              >
                {pendente ? 'Retirando acesso…' : 'Retirar acesso'}
              </Botao>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Faixa mensagem={mensagem} aoFechar={fecharMensagem} />
    </div>
  )
}
