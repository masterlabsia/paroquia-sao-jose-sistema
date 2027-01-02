'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { Pilula } from '@/componentes/pilula'
import { CABECALHO_AUTOMATICO } from '@/lib/auth/inatividade'
import { reais } from '@/lib/dinheiro'

import type { ItemDizimista } from '../../dominio/cadastro'
import { competenciaDe } from '../../dominio/competencia'
import {
  faseDoFechamento,
  fraseDeQuemFecha,
  type Indicavel,
  type PedidoAprovacao,
  type PedidoIndicacao,
  type PedidoPassagem,
} from '../../dominio/conferencia'
import type { DecisaoCorrecao } from '../../dominio/correcao'
import { extratoDoLote } from '../../dominio/extrato'
import type { EventoHistorico } from '../../dominio/historico'
import {
  corrigidoDepoisDeFechar,
  diaDoLote,
  nomeDoLote,
  SEM_CONFERENCIA,
  situacaoDoLote,
  type DadosPix,
  type EstadoDoLote,
  type PedidoCorrecao,
  type PedidoFechamento,
  type PedidoRegistro,
  type Registro,
  type ResultadoMesa,
} from '../../dominio/mesa'
import type { EscolhaRecibo, PedidoRecibo, ResultadoRecibo } from '../../dominio/recibo'
import type { BuscarDizimistas } from './busca-dizimista'
import type { EntregarCartao } from './cartao-na-mesa'
import { Conferencia } from './conferencia'
import { CorrecoesEmEspera } from './correcoes-em-espera'
import { CorrigirRegistro, type Correcao } from './corrigir-registro'
import { CartaoPix } from './dados-pix'
import { FecharLote } from './fechar-lote'
import { HistoricoDoLote } from './historico-do-lote'
import { IndicarPessoa } from './indicar-pessoa'
import { MudarHorario } from './mudar-horario'
import { RecibosDoLote, type RecibosDoLoteProps } from './recibos-do-lote'
import { RegistrarContribuicao } from './registrar-contribuicao'
import type { CompletarNaMesa } from './sugestao-na-mesa'
import { RegistrosDoLote } from './registros-do-lote'
import { TotaisDoLote } from './totais-do-lote'
import { useRecibo } from './use-recibo'

export interface MesaProps {
  inicial: EstadoDoLote
  opera: boolean
  /** Pároco e administração passam o fechamento a outra pessoa. */
  passa: boolean
  /** Aprova ou recusa correção de lote fechado. */
  decide: boolean
  indicaveis: Indicavel[]
  hoje: string
  pix: DadosPix
  escolhido: ItemDizimista | null
  escolhaRecibo: EscolhaRecibo
  recibos: Pick<RecibosDoLoteProps, 'papel' | 'podeEntregar' | 'entrega'>
  acoes: {
    buscar: BuscarDizimistas
    registrar: (pedido: PedidoRegistro) => Promise<ResultadoMesa>
    estornar: (id: string, motivo: string) => Promise<ResultadoMesa>
    corrigir: (pedido: PedidoCorrecao) => Promise<ResultadoMesa>
    pedirCorrecao: (pedido: PedidoCorrecao) => Promise<ResultadoMesa>
    pedirEstorno: (id: string, motivo: string) => Promise<ResultadoMesa>
    decidirCorrecao: (decisao: DecisaoCorrecao) => Promise<ResultadoMesa>
    pedirConferencia: (pedido: PedidoFechamento) => Promise<ResultadoMesa>
    indicar: (pedido: PedidoIndicacao) => Promise<ResultadoMesa>
    passar: (pedido: PedidoPassagem) => Promise<ResultadoMesa>
    aprovar: (pedido: PedidoAprovacao) => Promise<ResultadoMesa>
    fechar: (pedido: PedidoFechamento) => Promise<ResultadoMesa>
    mudarHorario: (lote: string, horario: string) => Promise<ResultadoMesa>
    verHistorico: (id: string) => Promise<EventoHistorico[]>
    emitirRecibo: (pedido: PedidoRecibo) => Promise<ResultadoRecibo>
    entregarCartao: EntregarCartao
    completar: CompletarNaMesa
  }
}

/** N01: o que um computador registra aparece no outro em até 10 segundos. */
const INTERVALO = 5000

function useEstadoDoLote(inicial: EstadoDoLote) {
  const [estado, setEstado] = useState(inicial)
  const [semConexao, setSemConexao] = useState(false)
  const vez = useRef(0)
  const roteador = useRouter()
  const endereco = `/dizimo/lotes/${inicial.lote.id}`

  const atualizar = useCallback(async () => {
    const minha = ++vez.current
    try {
      const resposta = await fetch(`${endereco}/estado`, {
        headers: { [CABECALHO_AUTOMATICO]: '1' },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      })
      if (minha !== vez.current) return
      if (resposta.status === 401) {
        const { motivo } = (await resposta.json()) as { motivo: string | null }
        const destino = new URLSearchParams({ proximo: endereco })
        if (motivo) destino.set('motivo', motivo)
        roteador.push(`/login?${destino}`)
        return
      }
      if (!resposta.ok) throw new Error(String(resposta.status))
      const novo = (await resposta.json()) as EstadoDoLote
      if (minha !== vez.current) return
      setEstado(novo)
      setSemConexao(false)
    } catch {
      if (minha === vez.current) setSemConexao(true)
    }
  }, [endereco, roteador])

  // Fechado, só muda se houver correção esperando: aí outra pessoa decide.
  const vivoAinda = estado.lote.situacao === 'aberto' || estado.correcoes.length > 0
  useEffect(() => {
    if (!vivoAinda) return
    let vivo = true
    let relogio: ReturnType<typeof setTimeout>
    // Marca a próxima só depois da resposta: em rede lenta não se acumulam.
    const agendar = () => {
      relogio = setTimeout(async () => {
        if (!document.hidden) await atualizar()
        if (vivo) agendar()
      }, INTERVALO)
    }
    const voltou = () => {
      if (!document.hidden) void atualizar()
    }
    agendar()
    document.addEventListener('visibilitychange', voltou)
    return () => {
      vivo = false
      clearTimeout(relogio)
      document.removeEventListener('visibilitychange', voltou)
    }
  }, [vivoAinda, atualizar])

  return { estado, semConexao, atualizar }
}

export function Mesa({
  inicial,
  opera,
  passa,
  decide,
  indicaveis,
  hoje,
  pix,
  escolhido,
  escolhaRecibo,
  recibos,
  acoes,
}: MesaProps) {
  const recibo = useRecibo()
  const emitirDevolucao = (envio: string, cupom: boolean) =>
    recibo.emitir(() => acoes.emitirRecibo({ modelo: 'devolucao', envio, cupom }))
  const { estado, semConexao, atualizar } = useEstadoDoLote(inicial)
  const [mexendo, setMexendo] = useState<{ registro: Registro; modo: Correcao } | null>(null)
  const [aberta, setAberta] = useState<
    'pedir' | 'fechar' | 'horario' | 'conferente' | 'passagem' | null
  >(null)
  const { lote, registros, fecha, quemFecha, correcoes } = estado
  const fase = faseDoFechamento(estado)
  // Passado o fechamento à única pessoa que registrou, não há mais quem aprove: ela
  // conta de novo e fecha, como em lote de uma pessoa só.
  const conferindo = lote.emConferencia && estado.aprovacoes.length > 0
  const aberto = lote.situacao === 'aberto'
  const registra = opera && aberto

  // O dizimista recém-inscrito vem no endereço. Recarregar não o escolhe de novo.
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina
        titulo={nomeDoLote(lote)}
        descricao={
          <span className="flex flex-wrap items-center gap-2">
            {diaDoLote(lote)} <Pilula>{situacaoDoLote(lote)}</Pilula>
            {lote.semConferencia ? <Pilula>{SEM_CONFERENCIA}</Pilula> : null}
          </span>
        }
        acao={
          registra || (passa && aberto) ? (
            <div className="flex flex-wrap gap-3">
              {registra && lote.origem === 'missa' ? (
                <Botao variante="discreto" onClick={() => setAberta('horario')}>
                  Mudar horário
                </Botao>
              ) : null}
              {passa ? (
                <Botao variante="discreto" onClick={() => setAberta('passagem')}>
                  Passar o fechamento
                </Botao>
              ) : null}
              {fecha && (fase === 'pedir' || conferindo) ? (
                <Botao
                  variante={fase === 'pedir' ? 'secundario' : 'discreto'}
                  onClick={() => setAberta('pedir')}
                >
                  {fase === 'pedir' ? 'Pedir conferência' : 'Mudar o contado'}
                </Botao>
              ) : null}
              {fecha && fase === 'fechar' ? (
                <Botao variante="secundario" onClick={() => setAberta('fechar')}>
                  Fechar lote
                </Botao>
              ) : null}
            </div>
          ) : null
        }
      />

      {aberto && (!fecha || quemFecha.indicadoPor) ? (
        <p className="text-apoio text-tinta-fraca">{fraseDeQuemFecha(lote.abertoPor, quemFecha)}</p>
      ) : null}
      {semConexao ? (
        <Aviso tom="atencao" role="status">
          Sem contato com o servidor. Os totais podem estar desatualizados. A tela tenta de novo
          sozinha.
        </Aviso>
      ) : null}
      {corrigidoDepoisDeFechar(estado) ? (
        <Aviso tom="atencao">
          Houve correção depois do fechamento. Os valores registrados já a incluem; o dinheiro
          contado continua o do dia.
        </Aviso>
      ) : null}

      {conferindo ? (
        <Conferencia
          estado={estado}
          aoAprovar={acoes.aprovar}
          aoIndicar={fecha || passa ? () => setAberta('conferente') : undefined}
          aoConcluir={atualizar}
        />
      ) : null}

      {!aberto ? (
        <CorrecoesEmEspera
          correcoes={correcoes}
          registros={registros}
          decide={decide}
          aoDecidir={acoes.decidirCorrecao}
          aoConcluir={atualizar}
        />
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {registra ? (
            <RegistrarContribuicao
              lote={lote}
              hoje={hoje}
              escolhido={escolhido}
              aoBuscar={acoes.buscar}
              aoRegistrar={acoes.registrar}
              aoEntregarCartao={acoes.entregarCartao}
              aoCompletar={acoes.completar}
              escolhaRecibo={escolhaRecibo}
              aoPedirRecibo={emitirDevolucao}
              aoConcluir={() => void atualizar()}
            />
          ) : null}
          {recibo.saida}
          <RegistrosDoLote
            lote={lote}
            registros={registros}
            opera={opera}
            emEspera={new Set(correcoes.map((c) => c.contribuicao))}
            aoMexer={(registro, modo) => setMexendo({ registro, modo })}
            aoPedirRecibo={(registro) => emitirDevolucao(registro.envio, false)}
          />
          <HistoricoDoLote id={lote.id} aoVer={acoes.verHistorico} />
        </div>
        <div className="flex flex-col gap-6">
          <TotaisDoLote lote={lote} registros={registros} indicadoPor={quemFecha.indicadoPor} />
          <RecibosDoLote
            lote={lote}
            {...recibos}
            extrato={extratoDoLote(estado, reais)}
            aoEmitir={acoes.emitirRecibo}
          />
          {registra ? <CartaoPix {...pix} /> : null}
        </div>
      </div>

      {mexendo ? (
        <CorrigirRegistro
          key={mexendo.registro.id + mexendo.modo}
          registro={mexendo.registro}
          modo={mexendo.modo}
          mesBase={competenciaDe(lote.data)}
          soPix={lote.origem === 'pix_direto'}
          pede={!aberto}
          aoFechar={() => setMexendo(null)}
          aoEstornar={aberto ? acoes.estornar : acoes.pedirEstorno}
          aoCorrigir={aberto ? acoes.corrigir : acoes.pedirCorrecao}
          aoBuscar={acoes.buscar}
          aoConcluir={() => void atualizar()}
        />
      ) : null}
      {(aberta === 'pedir' || aberta === 'fechar') && registra && fecha ? (
        <FecharLote
          lote={lote}
          registros={registros}
          aoCancelar={() => setAberta(null)}
          modo={aberta}
          conferido={conferindo}
          aoEnviar={aberta === 'pedir' ? acoes.pedirConferencia : acoes.fechar}
          aoConcluir={atualizar}
        />
      ) : null}
      {(aberta === 'conferente' || aberta === 'passagem') && aberto ? (
        <IndicarPessoa
          para={aberta === 'passagem' ? 'fechar' : 'conferir'}
          estado={estado}
          indicaveis={indicaveis}
          aoFechar={() => setAberta(null)}
          aoIndicar={acoes.indicar}
          aoPassar={acoes.passar}
          aoConcluir={atualizar}
        />
      ) : null}
      {aberta === 'horario' && registra ? (
        <MudarHorario
          lote={lote}
          aoFechar={() => setAberta(null)}
          aoMudar={acoes.mudarHorario}
          aoConcluir={() => void atualizar()}
        />
      ) : null}
    </div>
  )
}
