'use client'

import { useState, useTransition } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { nomeDaCompetencia } from '@/modules/dizimo/dominio/competencia'

import {
  LIMITE_CABECALHO,
  LIMITE_MENSAGEM,
  LIMITE_PIX,
  LIMITE_WHATSAPP,
  type DadosDaParoquia,
  type ResultadoParoquia,
} from '../../dominio/paroquia'

export interface DadosParoquiaProps {
  dados: DadosDaParoquia
  /** Só o pároco muda a chave da Secretaria. */
  decide: boolean
  /** Os que se pode escolher como início do uso. */
  meses: string[]
  aoSalvarPix: (chaves: string[], whatsapp: string) => Promise<ResultadoParoquia>
  aoMudarChave: (ligada: boolean) => Promise<ResultadoParoquia>
  aoSalvarRecibo: (cabecalho: string, mensagem: string) => Promise<ResultadoParoquia>
  aoSalvarInicio: (mes: string) => Promise<ResultadoParoquia>
}

function useSalvar() {
  const [resultado, setResultado] = useState<ResultadoParoquia | null>(null)
  const [pendente, iniciar] = useTransition()
  const salvar = (acao: () => Promise<ResultadoParoquia>) =>
    iniciar(async () =>
      setResultado(
        await acao().catch(() => ({
          erro: 'Sem resposta do servidor. Confira a internet e tente de novo.',
        })),
      ),
    )
  const aviso = resultado && (
    <Aviso tom={resultado.erro ? 'erro' : 'certo'} role={resultado.erro ? 'alert' : 'status'}>
      {resultado.erro ?? 'Salvo.'}
    </Aviso>
  )
  return { salvar, pendente, aviso }
}

export function DadosParoquia({
  dados,
  decide,
  meses,
  aoSalvarPix,
  aoMudarChave,
  aoSalvarRecibo,
  aoSalvarInicio,
}: DadosParoquiaProps) {
  const recibo = useSalvar()
  const pix = useSalvar()
  const chave = useSalvar()
  const inicio = useSalvar()
  const ligada = dados.secretariaRegistra

  return (
    <div className="flex max-w-[560px] flex-col gap-6">
      <Cartao>
        <form
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            const formulario = new FormData(evento.currentTarget)
            const ler = (campo: string) => String(formulario.get(campo) ?? '')
            pix.salvar(() => aoSalvarPix([ler('pix_1'), ler('pix_2')], ler('whatsapp')))
          }}
        >
          <div>
            <h2 className="text-subtitulo text-tinta">Dados para PIX</h2>
            <p className="mt-1 text-apoio text-tinta-fraca">
              A mesa do dízimo mostra estes dados a quem quer contribuir por PIX. Confira bem: chave
              errada manda o dinheiro para outra conta.
            </p>
          </div>
          <Campo
            rotulo="Chave PIX"
            name="pix_1"
            maxLength={LIMITE_PIX}
            autoComplete="off"
            defaultValue={dados.pix[0] ?? ''}
          />
          <Campo
            rotulo="Outra chave PIX"
            opcional
            name="pix_2"
            maxLength={LIMITE_PIX}
            autoComplete="off"
            defaultValue={dados.pix[1] ?? ''}
          />
          <Campo
            rotulo="WhatsApp para o comprovante"
            opcional
            name="whatsapp"
            type="tel"
            maxLength={LIMITE_WHATSAPP}
            autoComplete="off"
            defaultValue={dados.whatsapp}
          />
          {pix.aviso}
          <Botao type="submit" disabled={pix.pendente} className="self-start">
            {pix.pendente ? 'Salvando…' : 'Salvar dados do PIX'}
          </Botao>
        </form>
      </Cartao>

      <Cartao>
        <form
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            const formulario = new FormData(evento.currentTarget)
            const ler = (campo: string) => String(formulario.get(campo) ?? '')
            recibo.salvar(() => aoSalvarRecibo(ler('cabecalho'), ler('mensagem')))
          }}
        >
          <div>
            <h2 className="text-subtitulo text-tinta">Textos do recibo</h2>
            <p className="mt-1 text-apoio text-tinta-fraca">
              Valem para os próximos recibos. Os que já saíram ficam como estão.
            </p>
          </div>
          <Campo
            rotulo="Abaixo do nome da paróquia"
            opcional
            name="cabecalho"
            maxLength={LIMITE_CABECALHO}
            autoComplete="off"
            ajuda="Exemplo: o endereço e o telefone da Secretaria."
            defaultValue={dados.reciboCabecalho}
          />
          <Campo
            rotulo="Mensagem no fim"
            opcional
            name="mensagem"
            maxLength={LIMITE_MENSAGEM}
            autoComplete="off"
            ajuda="Exemplo: um versículo ou um agradecimento."
            defaultValue={dados.reciboMensagem}
          />
          {recibo.aviso}
          <Botao
            type="submit"
            variante="secundario"
            disabled={recibo.pendente}
            className="self-start"
          >
            {recibo.pendente ? 'Salvando…' : 'Salvar textos do recibo'}
          </Botao>
        </form>
      </Cartao>

      <Cartao className="flex flex-col gap-4">
        <div>
          <h2 className="text-subtitulo text-tinta">Dízimo recebido na Secretaria</h2>
          <p className="mt-1 text-corpo text-tinta">
            {ligada
              ? 'A própria Secretaria registra, e vê só os lotes que abriu.'
              : 'A Secretaria entrega o papel, e a Pastoral do Dízimo registra.'}
          </p>
          <p className="mt-1 text-apoio text-tinta-fraca">
            {decide
              ? 'Mudar não altera lotes antigos, e dá para voltar atrás.'
              : 'Só o pároco pode mudar isto.'}
          </p>
        </div>
        {chave.aviso}
        {decide ? (
          <Botao
            variante="secundario"
            disabled={chave.pendente}
            className="self-start"
            onClick={() => chave.salvar(() => aoMudarChave(!ligada))}
          >
            {ligada ? 'Voltar o registro para a Pastoral' : 'Permitir que a Secretaria registre'}
          </Botao>
        ) : null}
      </Cartao>

      <Cartao>
        <form
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            const mes = String(new FormData(evento.currentTarget).get('inicio') ?? '')
            inicio.salvar(() => aoSalvarInicio(mes))
          }}
        >
          <div>
            <h2 className="text-subtitulo text-tinta">Início do uso no Dízimo</h2>
            <p className="mt-1 text-apoio text-tinta-fraca">
              O primeiro mês em que as contribuições passaram a ser registradas aqui. O
              acompanhamento de quem parou de contribuir só conta a partir dele.
            </p>
          </div>
          <CampoSelecao
            rotulo="Mês de início"
            name="inicio"
            ajuda={
              dados.inicioDoUso
                ? undefined
                : 'Ainda não informado. Sem este mês, o acompanhamento não mostra ninguém.'
            }
            vazio={dados.inicioDoUso ? null : 'Escolha'}
            opcoes={meses.map((mes) => ({ valor: mes, texto: nomeDaCompetencia(mes) }))}
            defaultValue={dados.inicioDoUso ?? ''}
          />
          {inicio.aviso}
          <Botao
            type="submit"
            variante="secundario"
            disabled={inicio.pendente}
            className="self-start"
          >
            {inicio.pendente ? 'Salvando…' : 'Salvar mês de início'}
          </Botao>
        </form>
      </Cartao>
    </div>
  )
}
