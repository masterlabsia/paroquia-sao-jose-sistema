'use client'

import { useEffect } from 'react'

// Aviso de confirmação: faixa centrada na base, 2,8 s, role="status".
// É o único feedback de sucesso do sistema — o design system não tem toast
// colorido nem ícone sozinho.
//
// Componente CONTROLADO de propósito: a visibilidade é derivada de `mensagem`,
// e o efeito só avisa o pai quando o tempo acaba. Guardar `visivel` em estado
// local e ligá-lo dentro do efeito dispara `react-hooks/set-state-in-effect` —
// e o aviso é justo: renderiza uma vez escondido e outra visível, piscando.
export function Faixa({ mensagem, aoFechar }: { mensagem: string | null; aoFechar?: () => void }) {
  useEffect(() => {
    if (!mensagem || !aoFechar) return
    const t = setTimeout(aoFechar, 2800)
    return () => clearTimeout(t)
  }, [mensagem, aoFechar])

  if (!mensagem) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-campo border border-linha-forte bg-superficie shadow-painel px-5 py-3 text-corpo text-tinta"
    >
      {mensagem}
    </div>
  )
}
