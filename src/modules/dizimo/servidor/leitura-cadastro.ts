import 'server-only'

import { normalizarNome } from '@/modules/pessoas/dominio/nome'
import { lerTelefone } from '@/modules/pessoas/dominio/telefone'

import {
  AVISO_PRIVACIDADE,
  CAMPOS_ENDERECO,
  LIMITES,
  PREFERENCIAS_CONTATO,
  type CampoCadastro,
  type Endereco,
  type ErrosCadastro,
} from '../dominio/cadastro'
import {
  DO_TELEFONE,
  FALTAS,
  oQueFalta,
  type CadastroACompletar,
  type Falta,
} from '../dominio/completar'
import { dataExiste, lerDataBr, montar } from '../dominio/data'

/** O que `inscrever_dizimista` e `atualizar_dizimista` recebem. */
export type DadosCadastro = Record<string, string | number | boolean | null | Endereco>

export type LeituraCadastro =
  { erros: ErrosCadastro } | { dados: DadosCadastro; codigoResponsavel: number | null }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function leitor(formulario: FormData) {
  const texto = (campo: string) => {
    const valor = formulario.get(campo)
    return typeof valor === 'string' ? valor.trim() : ''
  }
  const inteiro = (campo: string) => {
    const valor = texto(campo)
    return valor === '' ? null : /^\d{1,9}$/.test(valor) ? Number(valor) : NaN
  }
  return { texto, inteiro }
}

function errosDoNascimento(
  dia: number | null,
  mes: number | null,
  ano: number | null,
  hoje: string,
): ErrosCadastro {
  if (dia === null && mes === null && ano === null) return {}
  if (dia === null) return { nascimento_dia: 'Falta o dia.' }
  if (mes === null) return { nascimento_mes: 'Falta o mês.' }
  // Sem ano, vale um bissexto: 29/02 existe.
  if (!dataExiste(ano ?? 2000, mes, dia)) return { nascimento_dia: 'Esta data não existe.' }
  if (ano !== null && (ano < 1900 || montar(ano, mes, dia) > hoje)) {
    return { nascimento_ano: 'Confira o ano, com 4 números.' }
  }
  return {}
}

const TELEFONE_INVALIDO = 'Confira o número. Exemplo: 21 98888-0000.'
const CODIGO_INVALIDO = 'O código só tem números.'

/** Lê e valida o formulário. O banco repete o essencial; aqui a mensagem é por campo. */
export function lerCadastro(formulario: FormData, hoje: string): LeituraCadastro {
  const erros: ErrosCadastro = {}
  const { texto, inteiro } = leitor(formulario)

  for (const [campo, limite] of Object.entries(LIMITES)) {
    if (texto(campo).length > limite) {
      erros[campo as CampoCadastro] = `Use no máximo ${limite} letras.`
    }
  }

  const nome = normalizarNome(texto('nome'))
  if (nome.length < 2) erros.nome = 'Escreva o nome completo.'

  const telefone = lerTelefone(texto('telefone'))
  if (telefone.situacao === 'sem_telefone') erros.telefone = 'Informe um telefone.'
  if (telefone.situacao === 'telefone_invalido') {
    erros.telefone = TELEFONE_INVALIDO
  }
  const secundario = lerTelefone(texto('telefone_secundario'))
  if (secundario.situacao === 'telefone_invalido') {
    erros.telefone_secundario = TELEFONE_INVALIDO
  }

  const email = texto('email')
  if (email && !EMAIL.test(email)) erros.email = 'Confira o e-mail. Exemplo: nome@exemplo.com.'

  const preferencia = texto('preferencia_contato')
  if (preferencia && !Object.hasOwn(PREFERENCIAS_CONTATO, preferencia)) {
    erros.preferencia_contato = 'Escolha uma das opções.'
  }

  const endereco: Endereco = {}
  for (const campo of CAMPOS_ENDERECO) if (texto(campo)) endereco[campo] = texto(campo)
  if (endereco.cep) {
    endereco.cep = endereco.cep.replace(/\D/g, '')
    if (endereco.cep.length !== 8) erros.cep = 'O CEP tem 8 números.'
  }
  if (endereco.uf) {
    endereco.uf = endereco.uf.toUpperCase()
    if (!/^[A-Z]{2}$/.test(endereco.uf)) erros.uf = 'Use a sigla do estado. Exemplo: RJ.'
  }
  // Cidade e UF já vêm escritas no formulário: sozinhas, não são um endereço.
  const temEndereco = Object.keys(endereco).some((c) => c !== 'cidade' && c !== 'uf')

  const [dia, mes, ano] = [
    inteiro('nascimento_dia'),
    inteiro('nascimento_mes'),
    inteiro('nascimento_ano'),
  ]
  Object.assign(erros, errosDoNascimento(dia, mes, ano, hoje))

  const textoCasamento = texto('casamento_em')
  const casamento = textoCasamento ? lerDataBr(textoCasamento) : null
  if (textoCasamento && (!casamento || casamento > hoje)) {
    erros.casamento_em = 'Escreva dia, mês e ano. Exemplo: 12/05/1990.'
  }

  const [desdeMes, desdeAno] = [inteiro('desde_mes'), inteiro('desde_ano')]
  let desde: string | null = null
  if (desdeMes !== null || desdeAno !== null) {
    if (desdeMes === null) erros.desde_mes = 'Falta o mês. Pode ser aproximado.'
    else if (desdeAno === null) erros.desde_ano = 'Falta o ano. Pode ser aproximado.'
    else if (!dataExiste(desdeAno, desdeMes, 1) || desdeAno < 1900) {
      erros.desde_ano = 'Confira o ano, com 4 números.'
    } else {
      desde = montar(desdeAno, desdeMes, 1)
      if (desde > hoje) erros.desde_ano = 'Esta data ainda não chegou.'
    }
  }

  const mirim = formulario.get('mirim') === 'on'
  const codigoResponsavel = mirim ? inteiro('responsavel_codigo') : null
  if (Number.isNaN(codigoResponsavel)) erros.responsavel_codigo = CODIGO_INVALIDO

  if (Object.keys(erros).length > 0) return { erros }

  const dados: DadosCadastro = {
    nome,
    nome_preferido: texto('nome_preferido'),
    telefone: telefone.telefone,
    telefone_whatsapp: formulario.get('telefone_whatsapp') === 'on',
    telefone_secundario: secundario.telefone,
    email,
    preferencia_contato: preferencia,
    observacao_contato: texto('observacao_contato'),
    endereco: temEndereco ? endereco : {},
    nascimento_dia: dia,
    nascimento_mes: mes,
    nascimento_ano: ano,
    casamento_em: casamento,
    missa_habitual: texto('missa_habitual'),
    pastorais: texto('pastorais'),
    dizimista_desde: desde,
    mirim,
    responsavel_nome: mirim ? texto('responsavel_nome') : null,
    responsavel_parentesco: mirim ? texto('responsavel_parentesco') : null,
  }
  // Só quando marcado: ausente, a função do banco mantém o que já havia.
  if (formulario.get('aviso') === 'on') dados.aviso_versao = AVISO_PRIVACIDADE.versao

  return { dados, codigoResponsavel }
}

export type LeituraCompletar =
  | { erros: ErrosCadastro }
  | {
      dados: Record<string, string | number | string[] | null>
      codigoResponsavel: number | null
      /** Preenchido aqui, mas outra pessoa da equipe completou antes: fica o dela. */
      mantidos: Falta[]
    }

/**
 * Só o que foi preenchido e ainda falta (DIZ-003-R05). `pessoa` é o cadastro lido
 * agora, e não o que a tela mostrava: por isso não apaga o que outra pessoa gravou.
 */
export function lerCompletar(
  formulario: FormData,
  pessoa: Pick<
    CadastroACompletar,
    'aniversario' | 'telefone' | 'mirim' | 'temResponsavel' | 'pendencias'
  >,
  hoje: string,
): LeituraCompletar {
  const { texto, inteiro } = leitor(formulario)
  const marcado = (campo: string) => formulario.get(campo) === 'on'
  const preenchidas: Record<Falta, boolean> = {
    aniversario: texto('nascimento_dia') !== '' || texto('nascimento_mes') !== '',
    telefone: texto('telefone') !== '' || marcado('telefone_certo'),
    responsavel: texto('responsavel_nome') !== '' || texto('responsavel_codigo') !== '',
    repetido: marcado('nao_repetido'),
  }
  const faltas = oQueFalta(pessoa)
  const vale = (falta: Falta) => preenchidas[falta] && faltas.includes(falta)

  const erros: ErrosCadastro = {}
  const dados: Record<string, string | number | string[] | null> = {}
  const resolvidas: string[] = []
  let codigoResponsavel: number | null = null

  if (vale('aniversario')) {
    const [dia, mes] = [inteiro('nascimento_dia'), inteiro('nascimento_mes')]
    Object.assign(erros, errosDoNascimento(dia, mes, null, hoje))
    Object.assign(dados, { nascimento_dia: dia, nascimento_mes: mes })
  }
  if (vale('telefone')) {
    const { situacao, telefone } = lerTelefone(texto('telefone'))
    if (situacao === 'telefone_invalido') erros.telefone = TELEFONE_INVALIDO
    else if (telefone && telefone !== pessoa.telefone) dados.telefone = telefone
    // O banco só tira o aviso quando o número muda: o mesmo número é "já conferi".
    else if (pessoa.telefone) resolvidas.push(...DO_TELEFONE)
    else erros.telefone = 'Informe um telefone.'
  }
  if (vale('responsavel')) {
    const nome = texto('responsavel_nome')
    const limite = LIMITES.responsavel_nome!
    if (nome.length > limite) erros.responsavel_nome = `Use no máximo ${limite} letras.`
    else if (nome) dados.responsavel_nome = nome
    codigoResponsavel = inteiro('responsavel_codigo')
    if (Number.isNaN(codigoResponsavel)) erros.responsavel_codigo = CODIGO_INVALIDO
  }
  if (vale('repetido')) resolvidas.push('possivel_repetido')
  if (resolvidas.length > 0) dados.pendencias_resolvidas = resolvidas

  if (Object.keys(erros).length > 0) return { erros }
  return {
    dados,
    codigoResponsavel,
    mantidos: FALTAS.filter((falta) => preenchidas[falta] && !faltas.includes(falta)),
  }
}
