import type { ManifestoModulo } from '@/lib/auth/navegacao'

// Evento e Caixa de evento — PRD §6: Pároco L E, Secretaria L E,
// Ação Social L, Cantina L/E (caixa), Tesouraria L (caixa),
// Cons. Econômico L (caixa), Admin L.
export const modulo = {
  id: 'eventos',
  rota: '/calendario',
  grupo: 'Calendário paroquial',
  rotulo: 'Calendário',
  descricao: 'Eventos e compromissos da paróquia.',
  icone: 'agenda',
  papeis: [
    'paroco',
    'secretaria',
    'tesouraria',
    'acao_social',
    'cantina',
    'conselho_economico',
    'admin',
  ],
} satisfies ManifestoModulo
