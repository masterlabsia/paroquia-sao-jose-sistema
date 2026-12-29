import type { Aniversario } from './aniversario'
import type { DataIso } from './data'

export interface ItemDizimista {
  id: string
  codigo: number
  nome: string
  telefone: string | null
  bairro: string | null
  aniversario: Aniversario | null
  ativo: boolean
}

export const PREFERENCIAS_CONTATO = {
  whatsapp: 'WhatsApp',
  ligacao: 'Ligação',
  email: 'E-mail',
  nenhum: 'Prefiro não receber',
} as const

export const CAMPOS_ENDERECO = [
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
  'referencia',
] as const
export type Endereco = Partial<Record<(typeof CAMPOS_ENDERECO)[number], string>>

export interface Dizimista extends ItemDizimista {
  nomePreferido: string | null
  telefoneWhatsapp: boolean
  telefoneSecundario: string | null
  email: string | null
  preferenciaContato: keyof typeof PREFERENCIAS_CONTATO | null
  observacaoContato: string | null
  endereco: Endereco
  nascimentoAno: number | null
  casamentoEm: DataIso | null
  missaHabitual: string | null
  pastorais: string | null
  dizimistaDesde: DataIso | null
  mirim: boolean
  responsavel: { nome: string | null; parentesco: string | null; codigo: number | null }
  pendencias: string[]
  motivoInativacao: string | null
  avisoEm: string | null
  avisoPor: string | null
  inscritoEm: string
  /** `null`: veio da importação. */
  inscritoPor: string | null
}

export type CampoCadastro =
  | 'nome'
  | 'nome_preferido'
  | 'telefone'
  | 'telefone_secundario'
  | 'email'
  | 'preferencia_contato'
  | 'observacao_contato'
  | (typeof CAMPOS_ENDERECO)[number]
  | 'nascimento_dia'
  | 'nascimento_mes'
  | 'nascimento_ano'
  | 'casamento_em'
  | 'missa_habitual'
  | 'pastorais'
  | 'desde_mes'
  | 'desde_ano'
  | 'responsavel_nome'
  | 'responsavel_parentesco'
  | 'responsavel_codigo'

export type ErrosCadastro = Partial<Record<CampoCadastro, string>>

/** Os limites do banco (`0006` e `0007`), para o formulário não passar deles. */
export const LIMITES: Partial<Record<CampoCadastro, number>> = {
  nome: 150,
  nome_preferido: 80,
  email: 200,
  observacao_contato: 200,
  logradouro: 150,
  numero: 20,
  complemento: 80,
  bairro: 80,
  cidade: 80,
  uf: 2,
  referencia: 150,
  missa_habitual: 40,
  pastorais: 200,
  responsavel_nome: 150,
  responsavel_parentesco: 40,
}

export interface ResultadoCadastro {
  id?: string
  erro?: string
  erros?: ErrosCadastro
}

export interface Parecido extends ItemDizimista {
  motivo: 'nome' | 'telefone'
}

export const MISSAS_HABITUAIS = [
  'Sábado, 16h',
  'Sábado, 18h',
  'Domingo, 7h',
  'Domingo, 9h',
  'Domingo, 18h',
  'Varia',
]

/** Muda quando o texto mudar: o cadastro guarda qual versão a pessoa ouviu. */
export const AVISO_PRIVACIDADE = {
  versao: '1',
  texto:
    'A paróquia guarda estes dados para manter o cadastro do dízimo e falar com você. ' +
    'Só a equipe autorizada vê. Só nome e telefone são obrigatórios, e você pode pedir ' +
    'para ver, corrigir ou retirar o que informou.',
}

export const PENDENCIAS: Record<string, { texto: string; seConfere: boolean }> = {
  ddd_presumido: {
    texto: 'O telefone veio sem DDD, e o sistema assumiu 21.',
    seConfere: true,
  },
  possivel_repetido: {
    texto: 'Há outro cadastro com nome igual ou quase igual. Pode ser a mesma pessoa.',
    seConfere: true,
  },
  // Estas só se resolvem preenchendo o telefone, não com um "já conferi".
  telefone_invalido: {
    texto: 'O telefone da lista antiga estava com número de dígitos errado.',
    seConfere: false,
  },
  sem_telefone: { texto: 'Falta o telefone.', seConfere: false },
}
