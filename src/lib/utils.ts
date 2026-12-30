import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// O tailwind-merge não conhece os tokens do projeto. Sem isto ele lê
// `text-rotulo` como COR e o descarta quando aparece `text-azul-sobre` depois:
// o botão perde o tamanho do texto, sem erro nenhum.
// Token novo de texto, raio ou sombra entra aqui também.
const juntar = extendTailwindMerge({
  extend: {
    theme: {
      text: ['heroi', 'titulo', 'seccao', 'subtitulo', 'corpo', 'apoio', 'rotulo', 'micro'],
      radius: ['bloco', 'cartao', 'campo', 'pilula'],
      shadow: ['cartao', 'painel', 'bloco', 'item'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return juntar(clsx(inputs))
}
