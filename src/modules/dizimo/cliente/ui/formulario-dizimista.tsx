'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition, type ReactNode } from 'react'

import { Aviso } from '@/componentes/aviso'
import { Botao } from '@/componentes/botao'
import { CaixaSelecao } from '@/componentes/caixa-selecao'
import { Campo, CampoSelecao } from '@/componentes/campo'
import { Cartao } from '@/componentes/cartao'
import { LinkBotao } from '@/componentes/link-botao'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import {
  AVISO_PRIVACIDADE,
  LIMITES,
  MISSAS_HABITUAIS,
  PREFERENCIAS_CONTATO,
  type CampoCadastro,
  type Dizimista,
  type Endereco,
  type ErrosCadastro,
  type Parecido,
  type ResultadoCadastro,
} from '../../dominio/cadastro'
import { MESES } from '../../dominio/competencia'
import { anoDe, formatarData, mesDe } from '../../dominio/data'
import { Parecidos } from './parecidos'

export interface FormularioDizimistaProps {
  /** Ausente: é inscrição nova. */
  dizimista?: Dizimista
  /** M20: veio da mesa. Salvar volta ao lote com a pessoa já escolhida. */
  lote?: string
  aoSalvar: (formulario: FormData) => Promise<ResultadoCadastro>
  aoBuscarParecidos: (nome: string, telefone: string, ignorar?: string) => Promise<Parecido[]>
  aoConsultarCep: (cep: string) => Promise<Endereco | null>
}

const OPCOES_MES = MESES.map((texto, i) => ({ valor: String(i + 1), texto }))
const OPCOES_PREFERENCIA = Object.entries(PREFERENCIAS_CONTATO).map(([valor, texto]) => ({
  valor,
  texto,
}))

const ROTULOS: Record<CampoCadastro, string> = {
  nome: 'Nome completo',
  nome_preferido: 'Como prefere ser chamado',
  telefone: 'Telefone principal',
  telefone_secundario: 'Outro telefone',
  email: 'E-mail',
  preferencia_contato: 'Prefere contato por',
  observacao_contato: 'Observação para contato',
  cep: 'CEP',
  logradouro: 'Rua',
  numero: 'Número',
  complemento: 'Complemento',
  bairro: 'Bairro',
  cidade: 'Cidade',
  uf: 'Estado',
  referencia: 'Ponto de referência',
  nascimento_dia: 'Dia',
  nascimento_mes: 'Mês',
  nascimento_ano: 'Ano',
  casamento_em: 'Aniversário de casamento',
  missa_habitual: 'Missa que costuma frequentar',
  pastorais: 'Pastorais ou grupos de que participa',
  desde_mes: 'Desde qual mês',
  desde_ano: 'Desde qual ano',
  responsavel_nome: 'Nome do responsável',
  responsavel_parentesco: 'Parentesco',
  responsavel_codigo: 'Código do responsável',
}

function Secao({
  titulo,
  texto,
  children,
}: {
  titulo: string
  texto?: string
  children: ReactNode
}) {
  return (
    <Cartao>
      <h2 className="text-subtitulo text-tinta">{titulo}</h2>
      {texto ? <p className="mt-1 text-apoio text-tinta-fraca">{texto}</p> : null}
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </Cartao>
  )
}

export function FormularioDizimista({
  dizimista: d,
  lote,
  aoSalvar,
  aoBuscarParecidos,
  aoConsultarCep,
}: FormularioDizimistaProps) {
  const roteador = useRouter()
  const formulario = useRef<HTMLFormElement>(null)
  const resumo = useRef<HTMLDivElement>(null)
  const [pendente, iniciar] = useTransition()
  const [erros, setErros] = useState<ErrosCadastro>({})
  const [erro, setErro] = useState<string>()
  const [parecidos, setParecidos] = useState<Parecido[]>([])
  const [mirim, setMirim] = useState(d?.mirim ?? false)
  const [avisoCep, setAvisoCep] = useState<string>()
  // Controlados porque o CEP preenche; o resto o navegador guarda.
  const [endereco, setEndereco] = useState({
    logradouro: d?.endereco.logradouro ?? '',
    bairro: d?.endereco.bairro ?? '',
    cidade: d?.endereco.cidade ?? 'Rio de Janeiro',
    uf: d?.endereco.uf ?? 'RJ',
  })
  const vezCep = useRef(0)
  const vezParecidos = useRef(0)
  const voltar = lote
    ? `/dizimo/lotes/${lote}`
    : d
      ? `/dizimo/dizimistas/${d.id}`
      : '/dizimo/dizimistas'

  const campo = (nome: CampoCadastro) => ({
    id: nome,
    name: nome,
    rotulo: ROTULOS[nome],
    erro: erros[nome],
    maxLength: LIMITES[nome],
    autoComplete: 'off',
  })
  const selecao = (nome: CampoCadastro) => ({
    id: nome,
    name: nome,
    rotulo: ROTULOS[nome],
    erro: erros[nome],
  })
  const doEndereco = (nome: keyof typeof endereco) => ({
    ...campo(nome),
    value: endereco[nome],
    onChange: (evento: { target: { value: string } }) =>
      setEndereco((antes) => ({ ...antes, [nome]: evento.target.value })),
  })

  async function conferirParecidos() {
    const dados = new FormData(formulario.current!)
    const minha = ++vezParecidos.current
    const achados = await aoBuscarParecidos(
      String(dados.get('nome')),
      String(dados.get('telefone')),
      d?.id,
      // É ajuda: se falhar, a inscrição segue.
    ).catch(() => [])
    if (minha === vezParecidos.current) setParecidos(achados)
  }

  async function preencherCep(cep: string) {
    const minha = ++vezCep.current
    if (cep.replace(/\D/g, '').length !== 8) return setAvisoCep(undefined)
    setAvisoCep('Procurando o endereço…')
    const achado = await aoConsultarCep(cep).catch(() => null)
    if (minha !== vezCep.current) return
    setAvisoCep(
      achado ? 'Endereço preenchido. Confira.' : 'CEP não encontrado. Escreva o endereço.',
    )
    if (!achado) return
    // CEP único de cidade não traz rua nem bairro: mantém o que a pessoa escreveu.
    setEndereco((antes) => ({
      logradouro: achado.logradouro || antes.logradouro,
      bairro: achado.bairro || antes.bairro,
      cidade: achado.cidade || antes.cidade,
      uf: achado.uf || antes.uf,
    }))
  }

  function salvar(dados: FormData) {
    iniciar(async () => {
      const resultado = await aoSalvar(dados).catch((): ResultadoCadastro => ({
        erro: d
          ? 'Sem resposta do servidor. Confira a internet e salve de novo.'
          : 'Sem resposta do servidor. Antes de salvar de novo, procure o nome na lista: a inscrição pode ter sido feita.',
      }))
      setErros(resultado.erros ?? {})
      setErro(resultado.erro)
      if (resultado.id) {
        roteador.push(
          lote
            ? `/dizimo/lotes/${lote}?dizimista=${resultado.id}`
            : `/dizimo/dizimistas/${resultado.id}?feito=${d ? 'salvo' : 'inscrito'}`,
        )
        return
      }
      requestAnimationFrame(() => resumo.current?.focus())
    })
  }

  const comErro = Object.keys(erros) as CampoCadastro[]

  return (
    <form
      ref={formulario}
      noValidate
      className="flex max-w-[640px] flex-col gap-6"
      // `action={}` limparia os campos ao voltar com erro.
      onSubmit={(evento) => {
        evento.preventDefault()
        salvar(new FormData(evento.currentTarget))
      }}
    >
      {erro || comErro.length > 0 ? (
        <Aviso tom="erro" role="alert" ref={resumo} tabIndex={-1}>
          {erro ?? (
            <>
              <p className="font-medium">Nada foi salvo ainda. Corrija:</p>
              <ul>
                {comErro.map((nome) => (
                  <li key={nome}>
                    <a
                      href={`#${nome}`}
                      className="inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                      {ROTULOS[nome]}: {erros[nome]}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Aviso>
      ) : null}

      <Secao
        titulo="Contato"
        texto="Só nome e telefone são obrigatórios. O resto pode ficar para depois."
      >
        <Campo
          {...campo('nome')}
          defaultValue={d?.nome}
          autoFocus={!d}
          required
          onBlur={() => void conferirParecidos()}
        />
        <Campo
          {...campo('telefone')}
          ajuda="Exemplo: 21 98888-0000. Sem DDD, o sistema usa 21."
          type="tel"
          inputMode="tel"
          defaultValue={d?.telefone ? formatarTelefone(d.telefone) : ''}
          required
          onBlur={() => void conferirParecidos()}
        />
        <CaixaSelecao
          name="telefone_whatsapp"
          rotulo="Este telefone tem WhatsApp"
          defaultChecked={d?.telefoneWhatsapp}
          className="px-0"
        />
        <Parecidos itens={parecidos} />
        <Campo {...campo('nome_preferido')} opcional defaultValue={d?.nomePreferido ?? ''} />
        <Campo
          {...campo('telefone_secundario')}
          opcional
          ajuda="Fixo, trabalho ou recado."
          type="tel"
          inputMode="tel"
          defaultValue={d?.telefoneSecundario ? formatarTelefone(d.telefoneSecundario) : ''}
        />
        <Campo
          {...campo('email')}
          opcional
          type="email"
          inputMode="email"
          defaultValue={d?.email ?? ''}
        />
        <CampoSelecao
          {...selecao('preferencia_contato')}
          opcional
          opcoes={OPCOES_PREFERENCIA}
          defaultValue={d?.preferenciaContato ?? ''}
        />
        <Campo
          {...campo('observacao_contato')}
          opcional
          ajuda="Exemplo: ligar depois das 18h."
          defaultValue={d?.observacaoContato ?? ''}
        />
      </Secao>

      <Secao titulo="Onde mora" texto="Opcional.">
        <Campo
          {...campo('cep')}
          ajuda={avisoCep ?? 'Preenche rua, bairro e cidade.'}
          inputMode="numeric"
          maxLength={9}
          defaultValue={d?.endereco.cep?.replace(/^(\d{5})(\d{3})$/, '$1-$2') ?? ''}
          onChange={(evento) => void preencherCep(evento.target.value)}
          className="max-w-48"
        />
        <Campo {...doEndereco('logradouro')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo {...campo('numero')} defaultValue={d?.endereco.numero ?? ''} />
          <Campo {...campo('complemento')} defaultValue={d?.endereco.complemento ?? ''} />
        </div>
        <Campo {...doEndereco('bairro')} />
        <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
          <Campo {...doEndereco('cidade')} />
          <Campo {...doEndereco('uf')} />
        </div>
        <Campo
          {...campo('referencia')}
          ajuda="Para uma visita encontrar a casa."
          defaultValue={d?.endereco.referencia ?? ''}
        />
      </Secao>

      <Secao titulo="Datas" texto="Opcional. O dia e o mês já bastam para lembrar do aniversário.">
        <fieldset>
          <legend className="mb-2 text-rotulo text-tinta">Nascimento</legend>
          <div className="grid gap-5 sm:grid-cols-[6rem_1fr_8rem]">
            <Campo
              {...campo('nascimento_dia')}
              inputMode="numeric"
              maxLength={2}
              defaultValue={d?.aniversario?.dia ?? ''}
            />
            <CampoSelecao
              {...selecao('nascimento_mes')}
              opcoes={OPCOES_MES}
              defaultValue={d?.aniversario?.mes ?? ''}
            />
            <Campo
              {...campo('nascimento_ano')}
              opcional
              inputMode="numeric"
              maxLength={4}
              defaultValue={d?.nascimentoAno ?? ''}
            />
          </div>
        </fieldset>
        <Campo
          {...campo('casamento_em')}
          ajuda="Exemplo: 12/05/1990."
          inputMode="numeric"
          maxLength={10}
          defaultValue={d?.casamentoEm ? formatarData(d.casamentoEm) : ''}
          className="max-w-48"
        />
      </Secao>

      <Secao titulo="Na paróquia" texto="Opcional.">
        <CampoSelecao
          {...selecao('missa_habitual')}
          opcoes={MISSAS_HABITUAIS.map((texto) => ({ valor: texto, texto }))}
          defaultValue={d?.missaHabitual ?? ''}
        />
        <Campo {...campo('pastorais')} defaultValue={d?.pastorais ?? ''} />
        <fieldset>
          <legend className="mb-2 text-rotulo text-tinta">
            Já era dizimista antes desta inscrição
          </legend>
          <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
            <CampoSelecao
              {...selecao('desde_mes')}
              opcoes={OPCOES_MES}
              defaultValue={d?.dizimistaDesde ? mesDe(d.dizimistaDesde) : ''}
            />
            <Campo
              {...campo('desde_ano')}
              inputMode="numeric"
              maxLength={4}
              defaultValue={d?.dizimistaDesde ? anoDe(d.dizimistaDesde) : ''}
            />
          </div>
        </fieldset>
      </Secao>

      <Secao titulo="Dizimista mirim">
        <CaixaSelecao
          name="mirim"
          rotulo="É dizimista mirim"
          descricao="O telefone principal deve ser o do responsável."
          checked={mirim}
          onChange={(evento) => setMirim(evento.target.checked)}
          className="px-0"
        />
        {mirim ? (
          <>
            <Campo
              {...campo('responsavel_nome')}
              opcional
              defaultValue={d?.responsavel.nome ?? ''}
            />
            <Campo
              {...campo('responsavel_parentesco')}
              opcional
              ajuda="Exemplo: mãe, avô."
              defaultValue={d?.responsavel.parentesco ?? ''}
            />
            <Campo
              {...campo('responsavel_codigo')}
              opcional
              ajuda="Se o responsável também for dizimista."
              inputMode="numeric"
              maxLength={9}
              defaultValue={d?.responsavel.codigo ?? ''}
              className="max-w-48"
            />
          </>
        ) : null}
      </Secao>

      {d?.avisoEm ? null : (
        <Secao titulo="Privacidade" texto="Leia para a pessoa:">
          <p className="border-l border-linha-forte pl-4 text-corpo text-tinta">
            {AVISO_PRIVACIDADE.texto}
          </p>
          <CaixaSelecao
            name="aviso"
            rotulo="Li o aviso para a pessoa"
            descricao="Fica registrado com o seu nome e a hora."
            className="px-0"
          />
        </Secao>
      )}

      <div className="flex flex-wrap gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente
            ? 'Salvando…'
            : d
              ? 'Salvar cadastro'
              : lote
                ? 'Inscrever e contribuir'
                : 'Inscrever dizimista'}
        </Botao>
        <LinkBotao href={voltar} variante="secundario">
          Cancelar
        </LinkBotao>
      </div>
    </form>
  )
}
