import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Família beneficiária e Entrega de cesta — PRD §6: Pároco L, Ação Social L E,
// Admin L. Todos os outros X. É a base mais sensível do sistema: leitura gera
// `select_sensivel` no audit_log (PRD §6.1.4).
//
// PENDENTE: "Item e estoque" tem outra linha na matriz (Tesouraria L, Cantina
// L E, Cons. Econômico L) e ainda não tem módulo. Ver relatório.
export const modulo = {
  id: 'acao-social',
  rota: '/acao-social',
  grupo: 'Ação social',
  rotulo: 'Ação social',
  descricao: 'Famílias atendidas e entrega de cestas.',
  icone: 'maos',
  papeis: ['paroco', 'acao_social', 'admin'],
} satisfies ManifestoModulo
