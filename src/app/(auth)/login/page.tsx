import Image from 'next/image'

import { FormularioLogin } from './formulario'

export default async function Login({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams
  const proximo = typeof params.proximo === 'string' ? params.proximo : '/'
  const avisoInatividade = params.motivo === 'inatividade'

  return (
    // Desktop: split 55/45. Celular: a foto vira faixa de ~30% da altura e o
    // formulário desce — por isso a ordem no DOM já é foto, depois formulário.
    <div className="flex min-h-screen flex-col md:flex-row">
      <div className="relative h-[30vh] md:h-auto md:w-[55%]">
        <Image
          src="/imagens/igreja.webp"
          alt=""
          fill
          priority
          sizes="(max-width: 768px) 100vw, 55vw"
          className="object-cover"
        />
        {/* Único gradiente permitido no sistema: existe para o wordmark branco
            ter contraste sobre a foto, não como decoração. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(28,31,38,0) 50%, rgba(28,31,38,0.65) 100%)',
          }}
        />
        <p className="absolute bottom-6 left-6 text-[28px] md:bottom-12 md:left-12 md:text-[40px] font-semibold leading-tight text-white">
          Paróquia São José
        </p>
      </div>

      <div className="flex flex-1 justify-center bg-papel px-6 py-8 md:items-center">
        <FormularioLogin proximo={proximo} avisoInatividade={avisoInatividade} />
      </div>
    </div>
  )
}
