import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Processo e dossiê — PRD §6: Pároco L, Secretaria L E, Admin L.
// Atenção à colisão de vocabulário do plano §10.1: aqui "dossiê" é o checklist
// de documentos da Fase 2.5, não a ficha do sacramento do protótipo.
export const modulo = {
  id: 'processos',
  rota: '/processos',
  grupo: 'Secretaria',
  rotulo: 'Processos',
  descricao: 'Pedidos em andamento e os documentos de cada um.',
  icone: 'pasta',
  papeis: ['paroco', 'secretaria', 'admin'],
} satisfies ManifestoModulo
