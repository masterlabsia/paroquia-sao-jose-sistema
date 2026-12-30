import { cn } from '@/lib/utils'

// Vocabulário de status do design system §4. A cor acompanha a palavra, nunca
// a substitui — "status nunca só por cor" é piso de acessibilidade da fase.
const VERDE = [
  'Adimplente',
  'Aceito',
  'Conciliado',
  'Entregue',
  'Liquidado',
  'Confirmado',
  'Rezado',
  'Suficiente',
  'Fechado',
  'Assinado',
]
const AMBAR = [
  'Pendente',
  'Em análise',
  'Aguardando',
  'Em conferência',
  'Divergente',
  'Previsto',
  'Repor',
  'Não retirado',
]
const VERMELHO = ['Inadimplente', 'Rejeitado', 'Estornado', 'Cancelado', 'Vencido', 'Faltando']
const NEUTRO = ['Inativo', 'A preparar', 'Sem segunda conferência']

function tomDe(texto: string): string {
  if (VERDE.includes(texto)) return 'bg-verde-fraco text-verde'
  if (AMBAR.includes(texto)) return 'bg-ambar-fraco text-ambar'
  if (VERMELHO.includes(texto)) return 'bg-vermelho-fraco text-vermelho'
  if (NEUTRO.includes(texto)) return 'bg-rebaixo text-tinta-fraca'
  return 'bg-azul-fraco text-azul'
}

export function Pilula({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pilula px-2 py-1 text-micro',
        tomDe(children),
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Cápsula mono: coordenada, CPF, código. */
export function Capsula({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pilula border border-linha bg-rebaixo px-2 py-1',
        'font-mono text-micro tabular-nums text-tinta',
        className,
      )}
    >
      {children}
    </span>
  )
}
