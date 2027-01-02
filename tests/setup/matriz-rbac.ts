import type { PapelSistema } from '@/lib/auth/papeis'

/**
 * A matriz RBAC do PRD §6, declarada como DADO e não como um `it()` por
 * combinação.
 *
 * É consumida por dois testes que se conferem mutuamente:
 *
 *  - `tests/arquitetura/manifestos.test.ts` (unit) confere contra os
 *    `modulo.ts` — ou seja, contra o que o MENU oferece. Camada 1.
 *  - `tests/rls/negativo.test.ts` (integração) confere contra o PostgREST —
 *    ou seja, contra o que a RLS PERMITE. Camada 2.
 *
 * Divergência entre as duas é falha de teste, não descoberta em produção.
 */

export const TODOS_OS_PAPEIS: readonly PapelSistema[] = [
  'paroco',
  'admin',
  'secretaria',
  'tesouraria',
  'pastoral_dizimo',
  'acao_social',
  'cantina',
  'conselho_economico',
]

/** Conta de desenvolvimento de cada papel, criada por `supabase/seed.sql`. */
export const CONTA_DO_PAPEL: Record<PapelSistema, string> = {
  paroco: 'paroco@psj.local',
  admin: 'admin@psj.local',
  secretaria: 'secretaria@psj.local',
  tesouraria: 'tesouraria@psj.local',
  pastoral_dizimo: 'dizimo@psj.local',
  acao_social: 'acaosocial@psj.local',
  cantina: 'cantina@psj.local',
  conselho_economico: 'conselho@psj.local',
}

/** Autenticado sem papel nenhum. O caso que mais escapa em revisão. */
export const CONTA_SEM_PAPEL = 'sempapel@psj.local'
/** Só dos testes de gestão de acesso: eles dão e tiram papel desta conta. */
export const CONTA_ACESSO = 'acesso@psj.local'
/** As outras duas pessoas da Pastoral, para a conferência do lote (DIZ-004). */
export const CONTA_PASTORAL_2 = 'dizimo2@psj.local'
export const CONTA_PASTORAL_3 = 'dizimo3@psj.local'
export const SENHA_DEV = 'desenvolvimento'

/**
 * Quem enxerga cada MÓDULO no menu. Derivado da matriz do PRD §6: qualquer
 * marca que não seja `X` conta como "aparece" — `L`, `E`, `A`, `Lb` e `La`.
 */
export const MODULOS_POR_PAPEL: Record<string, readonly PapelSistema[]> = {
  // Pessoa e família: Pároco L E, Secretaria L E, Tesouraria Lb,
  // Past. Dízimo Lb, Ação Social Lb, Cantina X, Cons. Econômico X, Admin L E.
  pessoas: ['paroco', 'secretaria', 'tesouraria', 'pastoral_dizimo', 'acao_social', 'admin'],
  // Sacramentos: Pároco L E, Secretaria L E, Admin L.
  sacramentos: ['paroco', 'secretaria', 'admin'],
  // Processo e dossiê: Pároco L, Secretaria L E, Admin L.
  processos: ['paroco', 'secretaria', 'admin'],
  // Dizimista + Contribuição: Pároco L, Secretaria L, Tesouraria L,
  // Past. Dízimo L E, Cons. Econômico La, Admin L.
  dizimo: ['paroco', 'secretaria', 'tesouraria', 'pastoral_dizimo', 'conselho_economico', 'admin'],
  // Lançamento/conciliação/plano de contas/fornecedor: Pároco L A,
  // Tesouraria L E, Cantina E, Cons. Econômico L, Admin L.
  financeiro: ['paroco', 'tesouraria', 'cantina', 'conselho_economico', 'admin'],
  // Família beneficiária + Entrega de cesta: Pároco L, Ação Social L E, Admin L.
  'acao-social': ['paroco', 'acao_social', 'admin'],
  // Evento + Caixa de evento: Pároco L E, Secretaria L E, Tesouraria L,
  // Ação Social L, Cantina L/E, Cons. Econômico L, Admin L.
  eventos: [
    'paroco',
    'secretaria',
    'tesouraria',
    'acao_social',
    'cantina',
    'conselho_economico',
    'admin',
  ],
  // Gestão de usuários (Pároco A, Admin E) + Audit log (Pároco L,
  // Cons. Econômico L total, Admin L).
  admin: ['paroco', 'conselho_economico', 'admin'],
}

/**
 * Quem lê cada TABELA pelo PostgREST. Uma linha aqui gera dez testes em
 * `negativo.test.ts` — oito papéis, mais sem-papel, mais anônimo.
 */
export const LEITURA_POR_TABELA: Record<string, readonly PapelSistema[]> = {
  // Pároco e Admin leem tudo. O Conselho, só a lista aberta: o resto vem sem valor,
  // por `auditoria_do_conselho()` (ADR 009). X para todos os outros.
  audit_log: ['paroco', 'conselho_economico', 'admin'],
  // Configuração institucional, sem dado pessoal: a casca precisa de nome e
  // logo em toda tela, para todo usuário autenticado.
  paroquia: TODOS_OS_PAPEIS,
  // Cada um vê os próprios papéis; pároco e admin veem todos, porque operam a
  // fila de aprovação. Por isso não há linha "sem acesso" aqui — o teste de
  // `usuario_papel` verifica ESCOPO, não ausência.
  usuario_papel: TODOS_OS_PAPEIS,
  // SDD 001, seção 7. Tesouraria fica fora de `pessoa` e `dizimista`: lê código
  // e nome por `dizimistas_basico()`. A Secretaria só entra em lote,
  // contribuição e recibo com a chave ligada, e só nos próprios.
  pessoa: ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'],
  dizimista: ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'],
  lote_lancamento: ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'],
  contribuicao: ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'],
  lote_aprovacao: ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'],
  lote_indicacao: ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'],
  correcao_pedida: ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'],
  recibo: ['paroco', 'admin', 'tesouraria', 'pastoral_dizimo'],
  cartao_aniversario: ['paroco', 'admin', 'secretaria', 'pastoral_dizimo'],
}

/**
 * O que a conta AUTENTICADA SEM PAPEL enxerga em cada tabela. É o caso que mais
 * escapa em revisão, e cada tabela responde diferente:
 *
 *  - `nada`     — a RLS filtra tudo.
 *  - `tudo`     — liberado a todo autenticado, por decisão explícita.
 *  - `proprias` — só as linhas em que ela própria é o sujeito.
 */
export type EscopoSemPapel = 'nada' | 'tudo' | 'proprias'

export const SEM_PAPEL_POR_TABELA: Record<string, EscopoSemPapel> = {
  // Nada. Auditoria é para pároco, conselho e admin.
  audit_log: 'nada',
  // Tudo: a casca mostra nome e logo em toda tela, e não há dado pessoal aqui.
  paroquia: 'tudo',
  // Só as próprias: quem tem um pedido de papel aguardando precisa vê-lo. O
  // seed cria exatamente esse caso para o teste ter alvo.
  usuario_papel: 'proprias',
  pessoa: 'nada',
  dizimista: 'nada',
  lote_lancamento: 'nada',
  contribuicao: 'nada',
  lote_aprovacao: 'nada',
  lote_indicacao: 'nada',
  correcao_pedida: 'nada',
  recibo: 'nada',
  cartao_aniversario: 'nada',
}

/**
 * Tabelas em que o anônimo não pode ler NADA. Allowlist de exposição anônima da
 * Fase 0 é vazia — se algum dia deixar de ser, é aqui que a exceção aparece,
 * explícita.
 */
export const TABELAS = Object.keys(LEITURA_POR_TABELA)
export const ALLOWLIST_ANONIMA: readonly string[] = []
