import {
  BookOpen,
  CalendarDays,
  FolderOpen,
  HandCoins,
  HeartHandshake,
  Landmark,
  Shield,
  Users,
  type LucideIcon,
} from 'lucide-react'

import type { NomeIcone } from '@/lib/auth/navegacao'

const ICONES: Record<NomeIcone, LucideIcon> = {
  agenda: CalendarDays,
  cofre: Landmark,
  escudo: Shield,
  livro: BookOpen,
  maos: HeartHandshake,
  moedas: HandCoins,
  pasta: FolderOpen,
  pessoas: Users,
}

/** Sempre ao lado do rótulo, por isso escondido do leitor de tela. */
export function IconeModulo({ nome, className }: { nome: NomeIcone; className?: string }) {
  const Icone = ICONES[nome]
  return <Icone aria-hidden="true" className={className} />
}
