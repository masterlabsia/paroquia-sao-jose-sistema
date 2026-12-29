import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Sacramentos — PRD §6: Pároco L E, Secretaria L E, Admin L. Todos os outros X.
export const modulo = {
  id: 'sacramentos',
  rota: '/secretaria',
  grupo: 'Secretaria',
  rotulo: 'Registros sacramentais',
  descricao: 'Livros de batismo, crisma e matrimônio.',
  icone: 'livro',
  papeis: ['paroco', 'secretaria', 'admin'],
} satisfies ManifestoModulo
