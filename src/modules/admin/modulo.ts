import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Gestão de usuários e Audit log — PRD §6:
// Gestão de usuários: Pároco A, Admin E, todos os outros X.
// Audit log: Pároco L, Cons. Econômico L total, Admin L.
//
// O Conselho Econômico entra aqui só pela auditoria, e é a defesa institucional
// contra suspeita de manipulação (PRD §6.1.1) — não é opcional.
export const modulo = {
  id: 'admin',
  rota: '/admin',
  grupo: 'Administração',
  rotulo: 'Administração',
  descricao: 'Quem acessa o sistema, com qual papel, e o registro do que foi feito.',
  icone: 'escudo',
  papeis: ['paroco', 'conselho_economico', 'admin'],
  sensivel: true,
} satisfies ManifestoModulo
