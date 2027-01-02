import 'server-only'

import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'

import { exigirPapel } from '@/lib/auth/guards'
import { temAlgumPapel } from '@/lib/auth/papeis'
import { obterUsuario } from '@/lib/auth/sessao'
import { hojeNaParoquia, horaNaParoquia } from '@/lib/hoje'
import { ehUuid } from '@/lib/uuid'

import { lerAbertura } from '../../dominio/abertura'
import { sugestaoDaMesa, type AvisoDaMesa } from '../../dominio/completar'
import { competenciaDe, lerMes } from '../../dominio/competencia'
import { somarDias, type DataIso } from '../../dominio/data'
import type { EstadoDoLote } from '../../dominio/mesa'
import { missasSemLote, type Missa } from '../../dominio/missa'
import {
  enderecoDoPeriodo,
  lerPeriodo,
  mesInteiro,
  somarLotes,
  trocarTipo,
} from '../../dominio/periodo'
import { COOKIE_PAPEL, COOKIE_RECIBO, lerEscolhaRecibo, lerPapel } from '../../dominio/recibo'
import { acessoAosLotes, exigirLeituraDeLotes, exigirOperacaoDeLotes } from '../acesso-lotes'
import { buscarCartaoAEntregar } from '../dados/cartoes'
import { buscarAtivo } from '../dados/completar'
import { buscarDizimista } from '../dados/dizimistas'
import { buscarDadosPix, buscarEstado, buscarIndicaveis, buscarResumos } from '../dados/lotes'
import { buscarExtratosEmitidos, buscarOriginal } from '../dados/recibos'
import {
  DECIDEM_CORRECAO,
  escreveCadastro,
  LEEM_CADASTRO,
  LEEM_LOTES,
  LEEM_TODOS_OS_LOTES,
  OPERAM_LOTES,
  PASSAM_FECHAMENTO,
  veContribuicao,
} from '../papeis'

// Leitura para RSC e rota, sem 'use server': com a diretiva viraria endpoint público.

/** A entrada do módulo. Cada papel vê a parte que lhe cabe. */
export async function consultarInicio() {
  const papeis = await exigirPapel(...LEEM_LOTES, 'conselho_economico')
  const acesso = await acessoAosLotes(papeis)
  const opera = acesso.pastoral || acesso.secretaria
  const hoje = hojeNaParoquia()
  const [abertos, semLote, mes] = await Promise.all([
    opera || acesso.leTodos ? buscarResumos() : null,
    // A Secretaria só vê os próprios lotes: para ela, toda missa pareceria sem lote.
    acesso.leTodos ? buscarMissasSemLote() : [],
    // DIZ-002-R07: pelo mesmo motivo, um total só com os lotes dela enganaria.
    acesso.leTodos ? buscarMes(competenciaDe(hoje)) : null,
  ])
  return {
    cadastro: LEEM_CADASTRO.some((papel) => papeis.includes(papel)),
    completa: escreveCadastro(papeis),
    acompanha: veContribuicao(papeis),
    opera,
    // Quem lê todos os lotes tem a prestação de contas (DIZ-002-R06).
    conselho: papeis.includes('conselho_economico') && !acesso.leTodos,
    pastoral: acesso.pastoral,
    abertos,
    semLote,
    leTodos: acesso.leTodos,
    hoje,
    mes: mes && {
      inicio: mes.inicio,
      endereco: enderecoDoPeriodo(mesInteiro(mes.inicio)),
      // Nulo: mês sem lote, que é diferente de zero.
      total: mes.lotes.length > 0 ? somarLotes(mes.lotes).total : null,
    },
  }
}

/** Os lotes com data no mês. A competência das contribuições não entra. */
async function buscarMes(inicio: DataIso) {
  return {
    inicio,
    lotes: await buscarResumos(mesInteiro(inicio)),
  }
}

async function buscarMissasSemLote(): Promise<Missa[]> {
  // O mesmo instante nos dois: à meia-noite, o dia e a hora discordariam.
  const agora = new Date()
  const hoje = hojeNaParoquia(agora)
  const lotes = await buscarResumos({ inicio: somarDias(hoje, -7), fim: hoje })
  return missasSemLote(hoje, horaNaParoquia(agora), lotes)
}

export async function consultarLotes(mes: unknown) {
  const papeis = await exigirPapel(...LEEM_LOTES)
  const acesso = await exigirLeituraDeLotes(papeis)
  return {
    ...(await buscarMes(lerMes(mes, hojeNaParoquia()))),
    opera: acesso.pastoral || acesso.secretaria,
  }
}

/** DIZ-002-R01. A Secretaria não entra, nem com a chave ligada. */
export async function consultarPrestacao(endereco: { mes?: unknown; domingo?: unknown }) {
  const papeis = await exigirPapel(...LEEM_TODOS_OS_LOTES)
  const hoje = hojeNaParoquia()
  const periodo = lerPeriodo(endereco, hoje)
  const [lotes, emitidos] = await Promise.all([
    buscarResumos(periodo),
    buscarExtratosEmitidos(periodo),
  ])
  return {
    periodo,
    outroTipo: trocarTipo(periodo, hoje),
    lotes,
    emitidos,
    hoje,
    abre: papeis.includes('pastoral_dizimo'),
    papel: lerPapel((await cookies()).get(COOKIE_PAPEL)?.value),
  }
}

export async function consultarAbertura(endereco: Parameters<typeof lerAbertura>[0]) {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  const { pastoral } = await exigirOperacaoDeLotes(papeis)
  const hoje = hojeNaParoquia()
  return { pastoral, hoje, ...lerAbertura(endereco, hoje, horaNaParoquia()) }
}

export async function consultarMesa(id: string, dizimistaId: unknown) {
  const papeis = await exigirPapel(...LEEM_LOTES)
  const acesso = await exigirLeituraDeLotes(papeis)
  if (!ehUuid(id)) notFound()
  const eu = await obterUsuario()
  const inicial = await buscarEstado(id, eu!.id)
  if (!inicial) notFound()

  const jarra = await cookies()
  const opera = acesso.pastoral || (acesso.secretaria && inicial.abriu)
  const passa = temAlgumPapel(papeis, PASSAM_FECHAMENTO)
  // M20: quem acabou de ser inscrito volta já escolhido.
  const escolhido = opera && ehUuid(dizimistaId) ? await buscarDizimista(dizimistaId) : null
  return {
    inicial,
    opera,
    passa,
    decide: temAlgumPapel(papeis, DECIDEM_CORRECAO),
    // Para quem opera também: o fechamento pode passar a esta pessoa com a tela aberta.
    indicaveis:
      inicial.lote.situacao === 'aberto' && (opera || passa) ? await buscarIndicaveis() : [],
    hoje: hojeNaParoquia(),
    pix: await buscarDadosPix(),
    escolhaRecibo: lerEscolhaRecibo(jarra.get(COOKIE_RECIBO)?.value),
    recibos: {
      papel: lerPapel(jarra.get(COOKIE_PAPEL)?.value),
      podeEntregar: opera || papeis.includes('tesouraria'),
      // Para quem não pode ver a entrega, a RLS devolve vazio.
      entrega: await buscarOriginal({ modelo: 'entrega_especie', lote: id }),
    },
    escolhido: escolhido && {
      id: escolhido.id,
      codigo: escolhido.codigo,
      nome: escolhido.nome,
      telefone: escolhido.telefone,
      bairro: escolhido.bairro,
      aniversario: escolhido.aniversario,
      ativo: escolhido.ativo,
    },
  }
}

/** N01: o que a mesa pergunta a cada 5 segundos. */
export async function consultarEstado(id: string): Promise<EstadoDoLote> {
  const papeis = await exigirPapel(...LEEM_LOTES)
  await exigirLeituraDeLotes(papeis)
  const eu = await obterUsuario()
  const estado = ehUuid(id) ? await buscarEstado(id, eu!.id) : null
  if (!estado) notFound()
  return estado
}

/** DIZ-001-R08 e DIZ-003-R06: o aviso ao escolher a pessoa. Só para quem opera a mesa. */
export async function consultarAvisoDaMesa(dizimista: string): Promise<AvisoDaMesa> {
  const papeis = await exigirPapel(...OPERAM_LOTES)
  await exigirOperacaoDeLotes(papeis)
  if (!ehUuid(dizimista)) notFound()
  const [cartao, pessoa] = await Promise.all([
    buscarCartaoAEntregar(dizimista),
    buscarAtivo(dizimista),
  ])
  if (cartao) return { cartao }
  const sugestao = pessoa && sugestaoDaMesa(pessoa)
  return sugestao && { sugestao }
}
