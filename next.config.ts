import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Exigido pelo Dockerfile multi-stage: gera .next/standalone com só o que a
  // imagem de produção precisa, sem node_modules inteiro.
  output: 'standalone',
  // Só existe em desenvolvimento. No canto padrão (inferior esquerdo) ele cobre
  // o botão "Sair" do menu e engole o clique.
  devIndicators: { position: 'bottom-right' },
}

export default nextConfig
