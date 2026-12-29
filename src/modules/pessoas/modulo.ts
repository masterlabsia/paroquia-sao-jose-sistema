import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Pessoa e família — PRD §6: Pároco L E, Secretaria L E, Tesouraria Lb,
// Past. Dízimo Lb, Ação Social Lb, Cantina X, Cons. Econômico X, Admin L E.
// `pessoas` é upstream: a seta aponta num sentido só (regra 5).
export const modulo = {
  id: 'pessoas',
  rota: '/membros',
  grupo: 'Membros',
  rotulo: 'Membros',
  descricao: 'Cadastro único de pessoas e famílias.',
  icone: 'pessoas',
  papeis: ['paroco', 'secretaria', 'tesouraria', 'pastoral_dizimo', 'acao_social', 'admin'],
} satisfies ManifestoModulo
