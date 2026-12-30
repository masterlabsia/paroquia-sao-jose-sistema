// Isomórfico. Só o TIPO do manifesto e funções puras que filtram uma lista
// recebida por parâmetro.
//
// REGRA 6 DAS DEPENDÊNCIAS: `lib/` nunca importa de `modules/`. Por isso este
// arquivo NÃO conhece os oito manifestos — quem os reúne é
// `src/modules/registro.ts`, que vive do lado certo da seta. O plano §3.2 diz
// que "lib/auth/navegacao.ts só coleta e filtra"; coletar aqui violaria a regra
// que o próprio plano impõe por lint, então a coleta desceu para `modules/`.

import type { PapelSistema } from '@/lib/auth/papeis'

/** Grupos do menu, no vocabulário do design system. A ordem é a do menu. */
export const GRUPOS_MENU = [
  'Painel',
  'Membros',
  'Secretaria',
  'Financeiro',
  'Ação social',
  'Pastorais',
  'Calendário paroquial',
  'Administração',
] as const

export type GrupoMenu = (typeof GRUPOS_MENU)[number]

/**
 * Só o NOME do ícone: `lib/` não conhece componente. Quem resolve é
 * `src/componentes/icone-modulo.tsx`, e o tipo fechado faz os dois andarem juntos.
 */
export type NomeIcone =
  'agenda' | 'cofre' | 'escudo' | 'livro' | 'maos' | 'moedas' | 'pasta' | 'pessoas'

export interface ManifestoModulo {
  id: string
  rota: `/${string}`
  grupo: GrupoMenu
  rotulo: string
  /** Uma frase, para quem usa: aparece no Painel e no topo da tela. */
  descricao: string
  icone: NomeIcone
  /** Papéis que enxergam o item no menu. Conferidos contra a matriz RBAC por teste. */
  papeis: readonly PapelSistema[]
  /** Entra na expiração por inatividade de 30 minutos (plano §3.5). */
  sensivel?: boolean
  /** Pílula âmbar do design system. Opcional, resolvida no servidor. */
  selo?: () => Promise<number>
}

export interface ItemMenu {
  grupo: GrupoMenu
  itens: ManifestoModulo[]
}

export function modulosVisiveis(
  modulos: readonly ManifestoModulo[],
  papeis: readonly PapelSistema[],
): ManifestoModulo[] {
  return modulos.filter((modulo) => modulo.papeis.some((papel) => papeis.includes(papel)))
}

/** Agrupa na ordem de `GRUPOS_MENU`, descartando grupo que ficou vazio. */
export function menuPorGrupo(
  modulos: readonly ManifestoModulo[],
  papeis: readonly PapelSistema[],
): ItemMenu[] {
  const visiveis = modulosVisiveis(modulos, papeis)
  return GRUPOS_MENU.map((grupo) => ({
    grupo,
    itens: visiveis.filter((modulo) => modulo.grupo === grupo),
  })).filter((entrada) => entrada.itens.length > 0)
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Busca do menu: acha pelo nome da tela, sem exigir acento nem maiúscula. */
export function combinaComBusca(rotulo: string, busca: string): boolean {
  return semAcento(rotulo).includes(semAcento(busca.trim()))
}

export function filtrarMenu(grupos: readonly ItemMenu[], busca: string): ItemMenu[] {
  return grupos
    .map(({ grupo, itens }) => ({
      grupo,
      itens: itens.filter((modulo) => combinaComBusca(modulo.rotulo, busca)),
    }))
    .filter((entrada) => entrada.itens.length > 0)
}

/** O proxy deriva daqui, em vez de manter uma lista MODULOS_SENSIVEIS à parte. */
export function rotasSensiveis(modulos: readonly ManifestoModulo[]): string[] {
  return modulos.filter((modulo) => modulo.sensivel).map((modulo) => modulo.rota)
}

export function ehRotaSensivel(caminho: string, rotas: readonly string[]): boolean {
  return rotas.some((rota) => caminho === rota || caminho.startsWith(`${rota}/`))
}
