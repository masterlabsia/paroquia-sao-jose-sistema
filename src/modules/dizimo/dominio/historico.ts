import { juntar } from './conferencia'

export interface RegistroHistorico {
  ocorridoEm: string
  quem: string
  acao: string
  entidade: string
  campos: string[]
  /** De quem é a aprovação, quem foi indicado e por quê, ou que correção se pediu. */
  detalhe?: string | null
}

export interface EventoHistorico {
  ocorridoEm: string
  quem: string
  texto: string
}

const ROTULOS: Record<string, string> = {
  nome: 'nome',
  nome_preferido: 'como prefere ser chamado',
  telefone: 'telefone',
  telefone_whatsapp: 'WhatsApp',
  telefone_secundario: 'outro telefone',
  email: 'e-mail',
  preferencia_contato: 'preferência de contato',
  observacao_contato: 'observação para contato',
  endereco: 'endereço',
  nascimento_dia: 'aniversário',
  nascimento_mes: 'aniversário',
  nascimento_ano: 'ano de nascimento',
  casamento_em: 'aniversário de casamento',
  aviso_versao: 'aviso de privacidade',
  mirim: 'dizimista mirim',
  responsavel_nome: 'responsável',
  responsavel_parentesco: 'responsável',
  responsavel_dizimista_id: 'responsável',
  missa_habitual: 'missa que frequenta',
  pastorais: 'pastorais',
  dizimista_desde: 'dizimista desde',
  pendencias: 'itens a conferir',
  status: 'situação',
}

export const ORIGEM_IMPORTACAO = 'script:importa-dizimistas'

const PASSOS_DA_CORRECAO: Record<string, string> = {
  pediu: 'Pediu',
  aprovou: 'Aprovou',
  recusou: 'Recusou',
}

const PASSOS_DO_CARTAO: Record<string, string> = {
  assinou: 'Marcou o cartão de aniversário como assinado',
  entregou: 'Entregou o cartão de aniversário',
  desfez_assinatura: 'Desfez a assinatura do cartão de aniversário',
  desfez_entrega: 'Desfez a entrega do cartão de aniversário',
}

/**
 * Uma gravação toca pessoa e dizimista e gera várias linhas de auditoria no
 * mesmo instante. Para quem lê, foi um ato só.
 */
export function resumirHistorico(registros: readonly RegistroHistorico[]): EventoHistorico[] {
  const atos = new Map<string, RegistroHistorico[]>()
  for (const registro of registros) {
    const chave = `${registro.ocorridoEm}|${registro.quem}`
    atos.set(chave, [...(atos.get(chave) ?? []), registro])
  }
  return [...atos.values()].map((linhas) => ({
    ocorridoEm: linhas[0]!.ocorridoEm,
    quem: linhas[0]!.quem === ORIGEM_IMPORTACAO ? 'Importação da lista antiga' : linhas[0]!.quem,
    texto: descrever(linhas) + aprovacoesQueCairam(linhas),
  }))
}

/** Quem muda o lote derruba as aprovações no mesmo ato (DIZ-004-R07). */
function aprovacoesQueCairam(linhas: readonly RegistroHistorico[]): string {
  const nomes = linhas
    .filter((l) => l.entidade === 'lote_aprovacao' && l.acao === 'update')
    .map((l) => l.detalhe ?? 'Sem nome')
  if (nomes.length === 0) return ''
  const quem = juntar(nomes)
  return nomes.length === 1 ? `. Caiu a aprovação de ${quem}` : `. Caíram as aprovações de ${quem}`
}

function descrever(linhas: readonly RegistroHistorico[]): string {
  const cartao = linhas.find((l) => l.entidade === 'cartao_aniversario')
  if (cartao) return PASSOS_DO_CARTAO[cartao.acao] ?? 'Mudou o cartão de aniversário'

  // Aprovar também estorna e registra, no mesmo ato: a decisão é que conta.
  const correcao = linhas.find((l) => l.entidade === 'correcao_pedida')
  if (correcao) return `${PASSOS_DA_CORRECAO[correcao.acao]} ${correcao.detalhe}`

  const contribuicoes = linhas.filter((l) => l.entidade === 'contribuicao')
  if (contribuicoes.length > 0) {
    const estornou = contribuicoes.some((l) => l.acao === 'update')
    const registrou = contribuicoes.some((l) => l.acao === 'insert')
    if (estornou && registrou) return 'Corrigiu uma contribuição'
    return estornou ? 'Estornou uma contribuição' : 'Registrou uma contribuição'
  }
  if (linhas.some((l) => l.entidade === 'dizimista' && l.acao === 'insert')) return 'Inscreveu'

  if (linhas.some((l) => l.entidade === 'lote_aprovacao' && l.acao === 'insert')) {
    return 'Conferiu e aprovou'
  }
  const indicacoes = linhas.filter((l) => l.entidade === 'lote_indicacao')
  if (indicacoes.length > 0) return `Indicou ${indicacoes.map((l) => l.detalhe).join('; ')}`

  const lote = linhas.find((l) => l.entidade === 'lote_lancamento')
  if (lote?.acao === 'insert') return 'Abriu o lote'
  if (lote?.campos.includes('status')) return 'Fechou o lote'
  if (lote?.campos.includes('conferencia_pedida_por')) return 'Pediu a conferência'
  if (lote?.campos.includes('conferencia_pedida_em')) return 'Mudou o dinheiro contado'
  if (lote?.campos.includes('horario')) return 'Mudou o horário da missa'

  const campos = [...new Set(linhas.flatMap((l) => l.campos).map((c) => ROTULOS[c]))].filter(
    (c) => c !== undefined,
  )
  return campos.length > 0 ? `Alterou: ${campos.join(', ')}` : 'Salvou sem mudar nada'
}
