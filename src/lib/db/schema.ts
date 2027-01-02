import {
  pgTable,
  index,
  uniqueIndex,
  foreignKey,
  pgPolicy,
  check,
  uuid,
  date,
  numeric,
  text,
  timestamp,
  boolean,
  bigint,
  jsonb,
  inet,
  smallint,
  unique,
  integer,
  time,
  pgEnum,
  pgSchema,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

// ---------------------------------------------------------------------------
// GERADO por scripts/corrige-schema-drizzle.mjs — não editar à mão.
// Stub do alvo das foreign keys. O pull não traz o schema `auth`, e o caminho B
// não o lê: `app_admin` não tem privilégio ali. Só a PK, que é o que a FK usa.
// ---------------------------------------------------------------------------
const authSchema = pgSchema('auth')
const users = authSchema.table('users', { id: uuid().primaryKey() })

export const formaContribuicao = pgEnum('forma_contribuicao', [
  'dinheiro',
  'debito',
  'credito',
  'pix',
])
export const modeloRecibo = pgEnum('modelo_recibo', [
  'devolucao',
  'entrega_especie',
  'extrato_lote',
  'extrato_periodo',
])
export const origemLote = pgEnum('origem_lote', ['missa', 'secretaria', 'pix_direto'])
export const papelSistema = pgEnum('papel_sistema', [
  'admin',
  'paroco',
  'secretaria',
  'tesouraria',
  'pastoral_dizimo',
  'acao_social',
  'cantina',
  'conselho_economico',
])
export const statusDizimista = pgEnum('status_dizimista', ['ativo', 'inativo'])
export const statusLote = pgEnum('status_lote', ['aberto', 'fechado', 'divergente'])
export const statusPapel = pgEnum('status_papel', [
  'solicitado',
  'aprovado',
  'rejeitado',
  'revogado',
])

export const correcaoPedida = pgTable(
  'correcao_pedida',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    contribuicaoId: uuid('contribuicao_id').notNull(),
    loteId: uuid('lote_id').notNull(),
    dizimistaId: uuid('dizimista_id'),
    competencia: date(),
    valor: numeric({ precision: 12, scale: 2 }),
    forma: formaContribuicao(),
    envioId: uuid('envio_id'),
    motivo: text().notNull(),
    pedidoPor: uuid('pedido_por').notNull(),
    pedidoEm: timestamp('pedido_em', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    aprovada: boolean(),
    decididoPor: uuid('decidido_por'),
    decididoEm: timestamp('decidido_em', { withTimezone: true, mode: 'string' }),
    motivoRecusa: text('motivo_recusa'),
  },
  (table) => [
    index('correcao_lote').using('btree', table.loteId.asc().nullsLast().op('uuid_ops')),
    uniqueIndex('correcao_uma_aprovada')
      .using('btree', table.contribuicaoId.asc().nullsLast().op('uuid_ops'))
      .where(sql`aprovada`),
    uniqueIndex('correcao_uma_em_espera')
      .using('btree', table.contribuicaoId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(aprovada IS NULL)`),
    foreignKey({
      columns: [table.contribuicaoId],
      foreignColumns: [contribuicao.id],
      name: 'correcao_pedida_contribuicao_id_fkey',
    }),
    foreignKey({
      columns: [table.decididoPor],
      foreignColumns: [users.id],
      name: 'correcao_pedida_decidido_por_fkey',
    }),
    foreignKey({
      columns: [table.dizimistaId],
      foreignColumns: [dizimista.id],
      name: 'correcao_pedida_dizimista_id_fkey',
    }),
    foreignKey({
      columns: [table.loteId],
      foreignColumns: [loteLancamento.id],
      name: 'correcao_pedida_lote_id_fkey',
    }),
    foreignKey({
      columns: [table.pedidoPor],
      foreignColumns: [users.id],
      name: 'correcao_pedida_pedido_por_fkey',
    }),
    pgPolicy('correcao_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`(( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema, 'tesouraria'::papel_sistema, 'pastoral_dizimo'::papel_sistema]) AS tem_papel) OR (( SELECT secretaria_registra() AS secretaria_registra) AND (EXISTS ( SELECT 1
   FROM lote_lancamento l
  WHERE ((l.id = correcao_pedida.lote_id) AND (l.aberto_por = ( SELECT auth.uid() AS uid)))))))`,
    }),
    check(
      'correcao_completa_ou_estorno',
      sql`num_nonnulls(dizimista_id, competencia, valor, forma, envio_id) = ANY (ARRAY[0, 5])`,
    ),
    check(
      'correcao_decisao',
      sql`CHECK (
CASE
    WHEN (aprovada IS NULL) THEN ((decidido_por IS NULL) AND (decidido_em IS NULL) AND (motivo_recusa IS NULL))
    ELSE ((decidido_por IS NOT NULL) AND (decidido_em IS NOT NULL) AND (decidido_por <> pedido_por) AND
    CASE
        WHEN aprovada THEN (motivo_recusa IS NULL)
        ELSE ((COALESCE(length(btrim(motivo_recusa)), 0) >= 10) AND (COALESCE(length(btrim(motivo_recusa)), 0) <= 500))
    END)
END)`,
    ),
    check('correcao_motivo', sql`(length(btrim(motivo)) >= 10) AND (length(btrim(motivo)) <= 500)`),
    check(
      'correcao_valida',
      sql`(valor > (0)::numeric) AND (EXTRACT(day FROM competencia) = (1)::numeric)`,
    ),
  ],
)

export const auditLog = pgTable(
  'audit_log',
  {
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity({
      name: 'audit_log_id_seq',
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    atorId: uuid('ator_id'),
    atorPapel: papelSistema('ator_papel'),
    atorOrigem: text('ator_origem'),
    acao: text().notNull(),
    entidade: text().notNull(),
    entidadeId: uuid('entidade_id'),
    payloadDiff: jsonb('payload_diff'),
    camposSensiveisAlterados: text('campos_sensiveis_alterados').array(),
    ip: inet(),
    userAgent: text('user_agent'),
    ocorridoEm: timestamp('ocorrido_em', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('idx_audit_ator').using(
      'btree',
      table.atorId.asc().nullsLast().op('uuid_ops'),
      table.ocorridoEm.desc().nullsFirst().op('uuid_ops'),
    ),
    index('idx_audit_entidade').using(
      'btree',
      table.entidade.asc().nullsLast().op('uuid_ops'),
      table.entidadeId.asc().nullsLast().op('timestamptz_ops'),
      table.ocorridoEm.desc().nullsFirst().op('text_ops'),
    ),
    index('idx_audit_ocorrido').using(
      'btree',
      table.ocorridoEm.desc().nullsFirst().op('timestamptz_ops'),
    ),
    pgPolicy('audit_log_escrita_app_admin', {
      as: 'permissive',
      for: 'insert',
      to: ['app_admin'],
      withCheck: sql`((ator_id IS NOT NULL) OR (ator_origem IS NOT NULL))`,
    }),
    pgPolicy('audit_log_leitura_app_admin', { as: 'permissive', for: 'select', to: ['app_admin'] }),
    pgPolicy('audit_log_leitura_autorizada', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
    }),
    check(
      'audit_log_acao_valida',
      sql`acao = ANY (ARRAY['insert'::text, 'update'::text, 'delete'::text, 'select_sensivel'::text, 'login'::text, 'login_falha'::text, 'export'::text])`,
    ),
    check('audit_log_ator_identificavel', sql`(ator_id IS NOT NULL) OR (ator_origem IS NOT NULL)`),
  ],
)

export const usuarioPapel = pgTable(
  'usuario_papel',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    authUserId: uuid('auth_user_id').notNull(),
    papel: papelSistema().notNull(),
    status: statusPapel().default('solicitado').notNull(),
    solicitadoPor: uuid('solicitado_por').notNull(),
    solicitadoEm: timestamp('solicitado_em', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    aprovadoPor: uuid('aprovado_por'),
    aprovadoEm: timestamp('aprovado_em', { withTimezone: true, mode: 'string' }),
    rejeitadoPor: uuid('rejeitado_por'),
    rejeitadoEm: timestamp('rejeitado_em', { withTimezone: true, mode: 'string' }),
    revogadoPor: uuid('revogado_por'),
    revogadoEm: timestamp('revogado_em', { withTimezone: true, mode: 'string' }),
    motivo: text(),
    concedidoPor: uuid('concedido_por').generatedAlwaysAs(sql`aprovado_por`),
    concedidoEm: timestamp('concedido_em', {
      withTimezone: true,
      mode: 'string',
    }).generatedAlwaysAs(sql`aprovado_em`),
    ativo: boolean().generatedAlwaysAs(sql`(status = 'aprovado'::status_papel)`),
    autorizadoEm: date('autorizado_em'),
    autorizacao: text(),
  },
  (table) => [
    index('usuario_papel_aprovados')
      .using('btree', table.authUserId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(status = 'aprovado'::status_papel)`),
    index('usuario_papel_fila_aprovacao')
      .using('btree', table.solicitadoEm.asc().nullsLast().op('timestamptz_ops'))
      .where(sql`(status = 'solicitado'::status_papel)`),
    uniqueIndex('usuario_papel_unico_vigente')
      .using(
        'btree',
        table.authUserId.asc().nullsLast().op('enum_ops'),
        table.papel.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(status = ANY (ARRAY['solicitado'::status_papel, 'aprovado'::status_papel]))`),
    foreignKey({
      columns: [table.aprovadoPor],
      foreignColumns: [users.id],
      name: 'usuario_papel_aprovado_por_fkey',
    }),
    foreignKey({
      columns: [table.authUserId],
      foreignColumns: [users.id],
      name: 'usuario_papel_auth_user_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.rejeitadoPor],
      foreignColumns: [users.id],
      name: 'usuario_papel_rejeitado_por_fkey',
    }),
    foreignKey({
      columns: [table.revogadoPor],
      foreignColumns: [users.id],
      name: 'usuario_papel_revogado_por_fkey',
    }),
    foreignKey({
      columns: [table.solicitadoPor],
      foreignColumns: [users.id],
      name: 'usuario_papel_solicitado_por_fkey',
    }),
    pgPolicy('usuario_papel_aprovacao', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`( SELECT tem_papel(ARRAY['paroco'::papel_sistema]) AS tem_papel)`,
      withCheck: sql`( SELECT tem_papel(ARRAY['paroco'::papel_sistema]) AS tem_papel)`,
    }),
    pgPolicy('usuario_papel_leitura', { as: 'permissive', for: 'select', to: ['authenticated'] }),
    pgPolicy('usuario_papel_leitura_app_admin', {
      as: 'permissive',
      for: 'select',
      to: ['app_admin'],
    }),
    pgPolicy('usuario_papel_solicitacao', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
    }),
    check(
      'usuario_papel_autorizacao_completa',
      sql`((autorizacao IS NULL) = (autorizado_em IS NULL)) AND ((autorizacao IS NULL) OR (length(btrim(autorizacao)) >= 10))`,
    ),
    check(
      'usuario_papel_autorizacao_so_aprovado',
      sql`(autorizacao IS NULL) OR (aprovado_por IS NOT NULL)`,
    ),
    check(
      'usuario_papel_estado_coerente',
      sql`CHECK (
CASE status
    WHEN 'solicitado'::status_papel THEN ((aprovado_por IS NULL) AND (rejeitado_por IS NULL) AND (revogado_por IS NULL))
    WHEN 'aprovado'::status_papel THEN ((aprovado_por IS NOT NULL) AND (aprovado_em IS NOT NULL) AND (rejeitado_por IS NULL) AND (revogado_por IS NULL))
    WHEN 'rejeitado'::status_papel THEN ((rejeitado_por IS NOT NULL) AND (rejeitado_em IS NOT NULL) AND (aprovado_por IS NULL) AND (revogado_por IS NULL))
    WHEN 'revogado'::status_papel THEN ((revogado_por IS NOT NULL) AND (revogado_em IS NOT NULL) AND (aprovado_por IS NOT NULL))
    ELSE NULL::boolean
END)`,
    ),
    check(
      'usuario_papel_segregacao_funcao',
      sql`(aprovado_por IS NULL) OR (aprovado_por <> solicitado_por) OR (autorizacao IS NOT NULL)`,
    ),
  ],
)

export const loteAprovacao = pgTable(
  'lote_aprovacao',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    loteId: uuid('lote_id').notNull(),
    pessoa: uuid().notNull(),
    aprovadoEm: timestamp('aprovado_em', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    caiuEm: timestamp('caiu_em', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('lote_aprovacao_lote').using('btree', table.loteId.asc().nullsLast().op('uuid_ops')),
    uniqueIndex('lote_aprovacao_uma_valendo')
      .using(
        'btree',
        table.loteId.asc().nullsLast().op('uuid_ops'),
        table.pessoa.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(caiu_em IS NULL)`),
    foreignKey({
      columns: [table.loteId],
      foreignColumns: [loteLancamento.id],
      name: 'lote_aprovacao_lote_id_fkey',
    }),
    foreignKey({
      columns: [table.pessoa],
      foreignColumns: [users.id],
      name: 'lote_aprovacao_pessoa_fkey',
    }),
    pgPolicy('lote_aprovacao_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`(( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema, 'tesouraria'::papel_sistema, 'pastoral_dizimo'::papel_sistema]) AS tem_papel) OR (( SELECT secretaria_registra() AS secretaria_registra) AND (EXISTS ( SELECT 1
   FROM lote_lancamento l
  WHERE ((l.id = lote_aprovacao.lote_id) AND (l.aberto_por = ( SELECT auth.uid() AS uid)))))))`,
    }),
  ],
)

export const loteIndicacao = pgTable(
  'lote_indicacao',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    loteId: uuid('lote_id').notNull(),
    noLugarDe: uuid('no_lugar_de'),
    indicado: uuid().notNull(),
    motivo: text().notNull(),
    indicadoPor: uuid('indicado_por').notNull(),
    indicadoEm: timestamp('indicado_em', { withTimezone: true, mode: 'string' })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (table) => [
    index('lote_indicacao_lote').using(
      'btree',
      table.loteId.asc().nullsLast().op('uuid_ops'),
      table.noLugarDe.asc().nullsLast().op('timestamptz_ops'),
      table.indicadoEm.desc().nullsFirst().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.indicado],
      foreignColumns: [users.id],
      name: 'lote_indicacao_indicado_fkey',
    }),
    foreignKey({
      columns: [table.indicadoPor],
      foreignColumns: [users.id],
      name: 'lote_indicacao_indicado_por_fkey',
    }),
    foreignKey({
      columns: [table.loteId],
      foreignColumns: [loteLancamento.id],
      name: 'lote_indicacao_lote_id_fkey',
    }),
    foreignKey({
      columns: [table.noLugarDe],
      foreignColumns: [users.id],
      name: 'lote_indicacao_no_lugar_de_fkey',
    }),
    pgPolicy('lote_indicacao_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`(( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema, 'tesouraria'::papel_sistema, 'pastoral_dizimo'::papel_sistema]) AS tem_papel) OR (( SELECT secretaria_registra() AS secretaria_registra) AND (EXISTS ( SELECT 1
   FROM lote_lancamento l
  WHERE ((l.id = lote_indicacao.lote_id) AND (l.aberto_por = ( SELECT auth.uid() AS uid)))))))`,
    }),
    check(
      'lote_indicacao_motivo',
      sql`(length(btrim(motivo)) >= 10) AND (length(btrim(motivo)) <= 500)`,
    ),
  ],
)

export const pessoa = pgTable(
  'pessoa',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    paroquiaId: uuid('paroquia_id').notNull(),
    nome: text().notNull(),
    nomePreferido: text('nome_preferido'),
    telefone: text(),
    telefoneWhatsapp: boolean('telefone_whatsapp').default(false).notNull(),
    telefoneSecundario: text('telefone_secundario'),
    email: text(),
    preferenciaContato: text('preferencia_contato'),
    observacaoContato: text('observacao_contato'),
    endereco: jsonb().default({}).notNull(),
    nascimentoDia: smallint('nascimento_dia'),
    nascimentoMes: smallint('nascimento_mes'),
    nascimentoAno: smallint('nascimento_ano'),
    casamentoEm: date('casamento_em'),
    avisoVersao: text('aviso_versao'),
    avisoEm: timestamp('aviso_em', { withTimezone: true, mode: 'string' }),
    avisoPor: uuid('aviso_por'),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    criadoPor: uuid('criado_por'),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'string' }),
    atualizadoPor: uuid('atualizado_por'),
    nomeBusca: text('nome_busca').generatedAlwaysAs(sql`sem_acento(nome)`),
  },
  (table) => [
    index('pessoa_aniversario').using(
      'btree',
      table.nascimentoMes.asc().nullsLast().op('int2_ops'),
      table.nascimentoDia.asc().nullsLast().op('int2_ops'),
    ),
    index('pessoa_nome_busca').using('gin', table.nomeBusca.asc().nullsLast().op('gin_trgm_ops')),
    index('pessoa_telefone').using('btree', table.telefone.asc().nullsLast().op('text_ops')),
    foreignKey({
      columns: [table.atualizadoPor],
      foreignColumns: [users.id],
      name: 'pessoa_atualizado_por_fkey',
    }),
    foreignKey({
      columns: [table.avisoPor],
      foreignColumns: [users.id],
      name: 'pessoa_aviso_por_fkey',
    }),
    foreignKey({
      columns: [table.criadoPor],
      foreignColumns: [users.id],
      name: 'pessoa_criado_por_fkey',
    }),
    foreignKey({
      columns: [table.paroquiaId],
      foreignColumns: [paroquia.id],
      name: 'pessoa_paroquia_id_fkey',
    }),
    pgPolicy('pessoa_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema, 'secretaria'::papel_sistema]) AS tem_papel)`,
    }),
    pgPolicy('pessoa_leitura_pastoral', { as: 'permissive', for: 'select', to: ['authenticated'] }),
    check('pessoa_aviso_coerente', sql`(aviso_versao IS NULL) = (aviso_em IS NULL)`),
    check(
      'pessoa_email_valido',
      sql`email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'::text`,
    ),
    check(
      'pessoa_endereco_valido',
      sql`(jsonb_typeof(endereco) = 'object'::text) AND ((endereco - ARRAY['cep'::text, 'logradouro'::text, 'numero'::text, 'complemento'::text, 'bairro'::text, 'cidade'::text, 'uf'::text, 'referencia'::text]) = '{}'::jsonb)`,
    ),
    check(
      'pessoa_nascimento_valido',
      sql`CHECK (
CASE
    WHEN ((nascimento_dia IS NULL) AND (nascimento_mes IS NULL)) THEN (nascimento_ano IS NULL)
    WHEN ((nascimento_dia IS NULL) OR (nascimento_mes IS NULL)) THEN false
    WHEN ((nascimento_ano < 1900) OR (nascimento_ano > 2100)) THEN false
    ELSE (make_date(COALESCE((nascimento_ano)::integer, 2000), (nascimento_mes)::integer, (nascimento_dia)::integer) IS NOT NULL)
END)`,
    ),
    check('pessoa_nome_valido', sql`(length(btrim(nome)) >= 2) AND (length(btrim(nome)) <= 150)`),
    check(
      'pessoa_preferencia_valida',
      sql`preferencia_contato = ANY (ARRAY['whatsapp'::text, 'ligacao'::text, 'email'::text, 'nenhum'::text])`,
    ),
    check(
      'pessoa_telefone_valido',
      sql`(telefone ~ '^[1-9][0-9]{9,10}$'::text) AND ((telefone_secundario IS NULL) OR (telefone_secundario ~ '^[1-9][0-9]{9,10}$'::text))`,
    ),
    check(
      'pessoa_textos_curtos',
      sql`(length(nome_preferido) <= 80) AND (length(observacao_contato) <= 200) AND (length(email) <= 200)`,
    ),
  ],
)

export const dizimista = pgTable(
  'dizimista',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    codigo: integer().generatedAlwaysAsIdentity({
      name: 'dizimista_codigo_seq',
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 2147483647,
      cache: 1,
    }),
    pessoaId: uuid('pessoa_id').notNull(),
    mirim: boolean().default(false).notNull(),
    responsavelNome: text('responsavel_nome'),
    responsavelParentesco: text('responsavel_parentesco'),
    responsavelDizimistaId: uuid('responsavel_dizimista_id'),
    missaHabitual: text('missa_habitual'),
    pastorais: text(),
    dizimistaDesde: date('dizimista_desde'),
    status: statusDizimista().default('ativo').notNull(),
    inativadoEm: timestamp('inativado_em', { withTimezone: true, mode: 'string' }),
    inativadoPor: uuid('inativado_por'),
    motivoInativacao: text('motivo_inativacao'),
    pendencias: text().array().default(['']).notNull(),
    importacaoChave: text('importacao_chave'),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    criadoPor: uuid('criado_por'),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'string' }),
    atualizadoPor: uuid('atualizado_por'),
  },
  (table) => [
    index('dizimista_responsavel')
      .using('btree', table.responsavelDizimistaId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(responsavel_dizimista_id IS NOT NULL)`),
    foreignKey({
      columns: [table.atualizadoPor],
      foreignColumns: [users.id],
      name: 'dizimista_atualizado_por_fkey',
    }),
    foreignKey({
      columns: [table.criadoPor],
      foreignColumns: [users.id],
      name: 'dizimista_criado_por_fkey',
    }),
    foreignKey({
      columns: [table.inativadoPor],
      foreignColumns: [users.id],
      name: 'dizimista_inativado_por_fkey',
    }),
    foreignKey({
      columns: [table.pessoaId],
      foreignColumns: [pessoa.id],
      name: 'dizimista_pessoa_id_fkey',
    }),
    foreignKey({
      columns: [table.responsavelDizimistaId],
      foreignColumns: [table.id],
      name: 'dizimista_responsavel_dizimista_id_fkey',
    }),
    unique('dizimista_codigo_key').on(table.codigo),
    unique('dizimista_pessoa_id_key').on(table.pessoaId),
    unique('dizimista_importacao_chave_key').on(table.importacaoChave),
    pgPolicy('dizimista_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema, 'secretaria'::papel_sistema, 'pastoral_dizimo'::papel_sistema]) AS tem_papel)`,
    }),
    check(
      'dizimista_pendencias_conhecidas',
      sql`pendencias <@ ARRAY['ddd_presumido'::text, 'telefone_invalido'::text, 'sem_telefone'::text, 'possivel_repetido'::text]`,
    ),
    check('dizimista_responsavel_outro', sql`responsavel_dizimista_id <> id`),
    check(
      'dizimista_responsavel_so_de_mirim',
      sql`mirim OR ((responsavel_nome IS NULL) AND (responsavel_parentesco IS NULL) AND (responsavel_dizimista_id IS NULL))`,
    ),
    check(
      'dizimista_situacao_coerente',
      sql`CHECK (
CASE status
    WHEN 'ativo'::status_dizimista THEN ((inativado_em IS NULL) AND (inativado_por IS NULL) AND (motivo_inativacao IS NULL))
    ELSE ((inativado_em IS NOT NULL) AND (length(btrim(motivo_inativacao)) > 0))
END)`,
    ),
    check(
      'dizimista_textos_curtos',
      sql`(length(responsavel_nome) <= 150) AND (length(responsavel_parentesco) <= 40) AND (length(missa_habitual) <= 40) AND (length(pastorais) <= 200) AND (length(motivo_inativacao) <= 300)`,
    ),
  ],
)

export const loteLancamento = pgTable(
  'lote_lancamento',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    origem: origemLote().notNull(),
    data: date().notNull(),
    horario: time(),
    contadoDinheiro: numeric('contado_dinheiro', { precision: 12, scale: 2 }),
    contadoDebito: numeric('contado_debito', { precision: 12, scale: 2 }),
    contadoCredito: numeric('contado_credito', { precision: 12, scale: 2 }),
    recebidoPor: text('recebido_por'),
    status: statusLote().default('aberto').notNull(),
    justificativa: text(),
    abertoPor: uuid('aberto_por').notNull(),
    abertoEm: timestamp('aberto_em', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    fechadoPor: uuid('fechado_por'),
    fechadoEm: timestamp('fechado_em', { withTimezone: true, mode: 'string' }),
    semConferencia: boolean('sem_conferencia').default(false).notNull(),
    conferenciaPedidaEm: timestamp('conferencia_pedida_em', { withTimezone: true, mode: 'string' }),
    conferenciaPedidaPor: uuid('conferencia_pedida_por'),
    versao: integer().default(1).notNull(),
  },
  (table) => [
    index('lote_abertos')
      .using('btree', table.abertoEm.asc().nullsLast().op('timestamptz_ops'))
      .where(sql`(status = 'aberto'::status_lote)`),
    index('lote_por_data').using('btree', table.data.desc().nullsFirst().op('date_ops')),
    uniqueIndex('lote_uma_missa')
      .using(
        'btree',
        table.data.asc().nullsLast().op('time_ops'),
        table.horario.asc().nullsLast().op('date_ops'),
      )
      .where(sql`(origem = 'missa'::origem_lote)`),
    foreignKey({
      columns: [table.abertoPor],
      foreignColumns: [users.id],
      name: 'lote_lancamento_aberto_por_fkey',
    }),
    foreignKey({
      columns: [table.conferenciaPedidaPor],
      foreignColumns: [users.id],
      name: 'lote_lancamento_conferencia_pedida_por_fkey',
    }),
    foreignKey({
      columns: [table.fechadoPor],
      foreignColumns: [users.id],
      name: 'lote_lancamento_fechado_por_fkey',
    }),
    pgPolicy('lote_abertura', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`((aberto_por = ( SELECT auth.uid() AS uid)) AND (( SELECT tem_papel(ARRAY['pastoral_dizimo'::papel_sistema]) AS tem_papel) OR ((origem = 'secretaria'::origem_lote) AND ( SELECT secretaria_registra() AS secretaria_registra))))`,
    }),
    pgPolicy('lote_fechamento', { as: 'permissive', for: 'update', to: ['authenticated'] }),
    pgPolicy('lote_leitura', { as: 'permissive', for: 'select', to: ['authenticated'] }),
    pgPolicy('lote_leitura_app_admin', { as: 'permissive', for: 'select', to: ['app_admin'] }),
    check(
      'lote_conferencia_completa',
      sql`(conferencia_pedida_em IS NULL) = (conferencia_pedida_por IS NULL)`,
    ),
    check(
      'lote_contado_valido',
      sql`(contado_dinheiro >= (0)::numeric) AND (contado_debito >= (0)::numeric) AND (contado_credito >= (0)::numeric)`,
    ),
    check('lote_horario_so_de_missa', sql`(origem = 'missa'::origem_lote) = (horario IS NOT NULL)`),
    check(
      'lote_pix_sem_caixa',
      sql`(origem <> 'pix_direto'::origem_lote) OR ((contado_dinheiro IS NULL) AND (contado_debito IS NULL) AND (contado_credito IS NULL))`,
    ),
    check(
      'lote_recebido_so_na_secretaria',
      sql`(origem = 'secretaria'::origem_lote) OR (recebido_por IS NULL)`,
    ),
    check(
      'lote_situacao_coerente',
      sql`CHECK (
CASE
    WHEN (status <> 'aberto'::status_lote) THEN ((fechado_por IS NOT NULL) AND (fechado_em IS NOT NULL) AND ((contado_dinheiro IS NOT NULL) OR (origem = 'pix_direto'::origem_lote)) AND ((status <> 'divergente'::status_lote) OR (length(btrim(justificativa)) >= 10)))
    WHEN (conferencia_pedida_em IS NOT NULL) THEN ((fechado_por IS NULL) AND (fechado_em IS NULL) AND ((contado_dinheiro IS NOT NULL) OR (origem = 'pix_direto'::origem_lote)))
    ELSE ((fechado_por IS NULL) AND (fechado_em IS NULL) AND (justificativa IS NULL) AND (contado_dinheiro IS NULL) AND (contado_debito IS NULL) AND (contado_credito IS NULL))
END)`,
    ),
    check(
      'lote_textos_curtos',
      sql`(length(recebido_por) <= 150) AND (length(justificativa) <= 500)`,
    ),
  ],
)

export const contribuicao = pgTable(
  'contribuicao',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    loteId: uuid('lote_id').notNull(),
    dizimistaId: uuid('dizimista_id').notNull(),
    competencia: date().notNull(),
    valor: numeric({ precision: 12, scale: 2 }).notNull(),
    forma: formaContribuicao().notNull(),
    dataPagamento: date('data_pagamento').notNull(),
    envioId: uuid('envio_id').notNull(),
    substituiId: uuid('substitui_id'),
    lancadoPor: uuid('lancado_por').notNull(),
    lancadoEm: timestamp('lancado_em', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    estornadoPor: uuid('estornado_por'),
    estornadoEm: timestamp('estornado_em', { withTimezone: true, mode: 'string' }),
    motivoEstorno: text('motivo_estorno'),
  },
  (table) => [
    index('contribuicao_competencia')
      .using(
        'btree',
        table.competencia.asc().nullsLast().op('date_ops'),
        table.dizimistaId.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(estornado_em IS NULL)`),
    index('contribuicao_dizimista').using(
      'btree',
      table.dizimistaId.asc().nullsLast().op('uuid_ops'),
      table.competencia.desc().nullsFirst().op('uuid_ops'),
    ),
    index('contribuicao_lote').using('btree', table.loteId.asc().nullsLast().op('uuid_ops')),
    foreignKey({
      columns: [table.dizimistaId],
      foreignColumns: [dizimista.id],
      name: 'contribuicao_dizimista_id_fkey',
    }),
    foreignKey({
      columns: [table.estornadoPor],
      foreignColumns: [users.id],
      name: 'contribuicao_estornado_por_fkey',
    }),
    foreignKey({
      columns: [table.lancadoPor],
      foreignColumns: [users.id],
      name: 'contribuicao_lancado_por_fkey',
    }),
    foreignKey({
      columns: [table.loteId],
      foreignColumns: [loteLancamento.id],
      name: 'contribuicao_lote_id_fkey',
    }),
    foreignKey({
      columns: [table.substituiId],
      foreignColumns: [table.id],
      name: 'contribuicao_substitui_id_fkey',
    }),
    unique('contribuicao_envio_unico').on(table.competencia, table.envioId),
    unique('contribuicao_substitui_id_key').on(table.substituiId),
    pgPolicy('contribuicao_estorno', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`(( SELECT tem_papel(ARRAY['pastoral_dizimo'::papel_sistema]) AS tem_papel) OR (( SELECT secretaria_registra() AS secretaria_registra) AND (EXISTS ( SELECT 1
   FROM lote_lancamento l
  WHERE ((l.id = contribuicao.lote_id) AND (l.aberto_por = ( SELECT auth.uid() AS uid)))))))`,
    }),
    pgPolicy('contribuicao_leitura', { as: 'permissive', for: 'select', to: ['authenticated'] }),
    pgPolicy('contribuicao_leitura_app_admin', {
      as: 'permissive',
      for: 'select',
      to: ['app_admin'],
    }),
    pgPolicy('contribuicao_registro', { as: 'permissive', for: 'insert', to: ['authenticated'] }),
    check('contribuicao_competencia_dia_1', sql`EXTRACT(day FROM competencia) = (1)::numeric`),
    check(
      'contribuicao_estorno_completo',
      sql`((estornado_por IS NULL) AND (estornado_em IS NULL) AND (motivo_estorno IS NULL)) OR ((estornado_por IS NOT NULL) AND (estornado_em IS NOT NULL) AND ((length(btrim(motivo_estorno)) >= 10) AND (length(btrim(motivo_estorno)) <= 500)))`,
    ),
    check('contribuicao_valor_positivo', sql`valor > (0)::numeric`),
  ],
)

export const paroquia = pgTable(
  'paroquia',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    nome: text().notNull(),
    cnpj: text(),
    diocese: text(),
    endereco: jsonb(),
    contato: jsonb(),
    logoUrl: text('logo_url'),
    secretariaRegistraDizimo: boolean('secretaria_registra_dizimo').default(false).notNull(),
    reciboCabecalho: text('recibo_cabecalho'),
    reciboMensagem: text('recibo_mensagem'),
    dizimoInicioDoUso: date('dizimo_inicio_do_uso'),
  },
  (table) => [
    pgPolicy('paroquia_atualizacao', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema]) AS tem_papel)`,
      withCheck: sql`( SELECT tem_papel(ARRAY['paroco'::papel_sistema, 'admin'::papel_sistema]) AS tem_papel)`,
    }),
    pgPolicy('paroquia_escrita', { as: 'permissive', for: 'insert', to: ['authenticated'] }),
    pgPolicy('paroquia_leitura', { as: 'permissive', for: 'select', to: ['authenticated'] }),
    pgPolicy('paroquia_leitura_app_admin', { as: 'permissive', for: 'select', to: ['app_admin'] }),
    check(
      'paroquia_inicio_do_uso_valido',
      sql`(EXTRACT(day FROM dizimo_inicio_do_uso) = (1)::numeric) AND (dizimo_inicio_do_uso >= '2020-01-01'::date)`,
    ),
    check('paroquia_recibo_cabecalho_check', sql`length(recibo_cabecalho) <= 200`),
    check('paroquia_recibo_mensagem_check', sql`length(recibo_mensagem) <= 300`),
  ],
)

export const recibo = pgTable(
  'recibo',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    numero: bigint({ mode: 'number' }).generatedAlwaysAsIdentity({
      name: 'recibo_numero_seq',
      startWith: 1,
      increment: 1,
      minValue: 1,
      maxValue: 9223372036854775807,
      cache: 1,
    }),
    modelo: modeloRecibo().notNull(),
    envioId: uuid('envio_id'),
    loteId: uuid('lote_id'),
    periodoInicio: date('periodo_inicio'),
    periodoFim: date('periodo_fim'),
    conteudo: jsonb().notNull(),
    viaDe: uuid('via_de'),
    emitidoPor: uuid('emitido_por').notNull(),
    emitidoEm: timestamp('emitido_em', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('recibo_devolucao_original')
      .using('btree', table.envioId.asc().nullsLast().op('uuid_ops'))
      .where(sql`((modelo = 'devolucao'::modelo_recibo) AND (via_de IS NULL))`),
    uniqueIndex('recibo_entrega_original')
      .using('btree', table.loteId.asc().nullsLast().op('uuid_ops'))
      .where(sql`((modelo = 'entrega_especie'::modelo_recibo) AND (via_de IS NULL))`),
    index('recibo_por_lote').using('btree', table.loteId.asc().nullsLast().op('uuid_ops')),
    foreignKey({
      columns: [table.emitidoPor],
      foreignColumns: [users.id],
      name: 'recibo_emitido_por_fkey',
    }),
    foreignKey({
      columns: [table.loteId],
      foreignColumns: [loteLancamento.id],
      name: 'recibo_lote_id_fkey',
    }),
    foreignKey({
      columns: [table.viaDe],
      foreignColumns: [table.id],
      name: 'recibo_via_de_fkey',
    }),
    unique('recibo_numero_key').on(table.numero),
    pgPolicy('recibo_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`pode_recibo(modelo, lote_id)`,
    }),
    check(
      'recibo_origem_coerente',
      sql`CHECK (
CASE modelo
    WHEN 'devolucao'::modelo_recibo THEN ((envio_id IS NOT NULL) AND (lote_id IS NOT NULL) AND (periodo_inicio IS NULL) AND (periodo_fim IS NULL))
    WHEN 'extrato_periodo'::modelo_recibo THEN ((envio_id IS NULL) AND (lote_id IS NULL) AND (periodo_inicio IS NOT NULL) AND (periodo_fim >= periodo_inicio))
    ELSE ((envio_id IS NULL) AND (lote_id IS NOT NULL) AND (periodo_inicio IS NULL) AND (periodo_fim IS NULL))
END)`,
    ),
  ],
)

export const cartaoAniversario = pgTable(
  'cartao_aniversario',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    dizimistaId: uuid('dizimista_id').notNull(),
    ano: smallint().notNull(),
    assinadoPor: uuid('assinado_por'),
    assinadoEm: timestamp('assinado_em', { withTimezone: true, mode: 'string' }),
    entreguePor: uuid('entregue_por'),
    entregueEm: timestamp('entregue_em', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({
      columns: [table.assinadoPor],
      foreignColumns: [users.id],
      name: 'cartao_aniversario_assinado_por_fkey',
    }),
    foreignKey({
      columns: [table.dizimistaId],
      foreignColumns: [dizimista.id],
      name: 'cartao_aniversario_dizimista_id_fkey',
    }),
    foreignKey({
      columns: [table.entreguePor],
      foreignColumns: [users.id],
      name: 'cartao_aniversario_entregue_por_fkey',
    }),
    unique('cartao_um_por_ano').on(table.dizimistaId, table.ano),
    pgPolicy('cartao_leitura', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`( SELECT tem_papel(ARRAY['pastoral_dizimo'::papel_sistema, 'secretaria'::papel_sistema, 'paroco'::papel_sistema, 'admin'::papel_sistema]) AS tem_papel)`,
    }),
    check('cartao_aniversario_ano_check', sql`(ano >= 2020) AND (ano <= 2100)`),
    check('cartao_assinatura_completa', sql`(assinado_por IS NULL) = (assinado_em IS NULL)`),
    check('cartao_entrega_completa', sql`(entregue_por IS NULL) = (entregue_em IS NULL)`),
    check('cartao_so_entrega_assinado', sql`(entregue_em IS NULL) OR (assinado_em IS NOT NULL)`),
  ],
)
