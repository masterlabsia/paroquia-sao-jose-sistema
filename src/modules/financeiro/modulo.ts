import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Lançamento, conciliação, plano de contas, fornecedor — PRD §6:
// Pároco L A, Tesouraria L E, Cantina E (lançamento), Cons. Econômico L,
// Admin L. Secretaria e Ação Social X.
//
// `sensivel`: entra na expiração por inatividade de 30 minutos (plano §3.5).
export const modulo = {
  id: 'financeiro',
  rota: '/financeiro',
  grupo: 'Financeiro',
  rotulo: 'Tesouraria',
  descricao: 'Lançamentos, conciliação e contas da paróquia.',
  icone: 'cofre',
  papeis: ['paroco', 'tesouraria', 'cantina', 'conselho_economico', 'admin'],
  sensivel: true,
} satisfies ManifestoModulo
