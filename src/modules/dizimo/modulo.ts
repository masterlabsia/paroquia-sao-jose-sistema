import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Dizimista e Contribuição — PRD §6: Pároco L, Secretaria L (dizimista),
// Tesouraria L, Past. Dízimo L E, Cons. Econômico La, Admin L.
export const modulo = {
  id: 'dizimo',
  rota: '/dizimo',
  grupo: 'Pastorais',
  rotulo: 'Dízimo',
  descricao: 'Dizimistas e contribuições de cada competência.',
  icone: 'moedas',
  sensivel: true,
  papeis: ['paroco', 'secretaria', 'tesouraria', 'pastoral_dizimo', 'conselho_economico', 'admin'],
} satisfies ManifestoModulo
