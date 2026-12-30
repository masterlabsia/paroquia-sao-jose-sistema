#!/usr/bin/env node
// Verifica (1) padrões proibidos em .tsx e (2) contraste dos tokens nos dois
// temas. Sem dependência: roda antes mesmo do `npm ci`.
//   node verificar.mjs                  todo o src/
//   node verificar.mjs src/x.tsx ...    só estes arquivos
//   node verificar.mjs --tokens         só o contraste
import { existsSync, globSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..')
const RAIZ = join(SKILL, '../../..')
const args = process.argv.slice(2)

const PALETA =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const REGRAS = [
  [/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?=['"\s;,)\]])/i, 'hex: use token'],
  [/\brgba?\(/, 'rgb(): use token'],
  [new RegExp(`-(?:${PALETA})-\\d{2,3}\\b`), 'paleta do Tailwind: use token'],
  [
    /\brounded(?:-[a-z]{1,2})?-(?:\[|sm\b|md\b|lg\b|xl\b|\dxl\b)/,
    'raio: use cartao, campo ou pilula',
  ],
  [/\btext-(?:xs|sm|base|lg|xl|\dxl)\b|\btext-\[\d/, 'tamanho de texto: use heroi…micro'],
  [/\bshadow-(?:2?xs|sm|md|lg|xl|2xl|\[)/, 'sombra: use cartao ou painel'],
  [/\btext-white\b/, 'text-white: use text-azul-sobre'],
  [/\bdark:/, 'dark: em componente: falta token'],
  [/\bbackdrop-blur|\bblur-/, 'blur é proibido'],
  [/\bbg-(?:linear|gradient|radial|conic)-|(?:linear|radial)-gradient\(/, 'gradiente é proibido'],
  [/\buppercase\b/, 'caixa alta é proibida'],
]
// A foto do login: único gradiente permitido, com wordmark branco por cima.
const ISENTOS = new Set(['src/app/(auth)/login/page.tsx'])

function semComentarios(codigo) {
  const branco = (t) => t.replace(/[^\n]/g, ' ')
  return codigo.replace(/\/\*[\s\S]*?\*\//g, branco).replace(/(^|\s)\/\/.*$/gm, branco)
}

function verificarCodigo() {
  const pedidos = args.filter((a) => !a.startsWith('--'))
  const arquivos = pedidos.length
    ? pedidos
    : globSync('src/**/*.tsx', { cwd: RAIZ }).map((a) => join(RAIZ, a))
  let total = 0
  for (const arquivo of arquivos) {
    const nome = relative(RAIZ, join(arquivo.startsWith('/') ? '' : process.cwd(), arquivo))
    if (ISENTOS.has(nome)) continue
    semComentarios(readFileSync(arquivo, 'utf8'))
      .split('\n')
      .forEach((linha, i) => {
        for (const [padrao, motivo] of REGRAS) {
          const achado = linha.match(padrao)
          if (!achado) continue
          total++
          console.log(`${nome}:${i + 1}  ${motivo}  (${achado[0].trim()})`)
        }
      })
  }
  console.log(total ? `\n${total} ocorrência(s) em código.` : 'Código: ok.')
  return total
}

function lerCores(css, seletor) {
  const inicio = css.indexOf(seletor)
  if (inicio < 0) return {}
  const bloco = css.slice(inicio, css.indexOf('\n}', inicio))
  return Object.fromEntries(
    [...bloco.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  )
}

const luminancia = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const FUNDOS = ['papel', 'superficie', 'rebaixo', 'realce']
const PARES = [
  ...['tinta', 'tinta-fraca', 'tinta-sutil', 'azul'].flatMap((t) => FUNDOS.map((f) => [t, f, 4.5])),
  ['azul-sobre', 'azul', 4.5],
  ['azul-sobre', 'azul-escuro', 4.5],
  ['azul', 'azul-fraco', 4.5],
  ['destaque-sobre', 'destaque', 4.5],
  ...['verde', 'ambar', 'vermelho'].flatMap((s) => [
    [s, `${s}-fraco`, 4.5],
    [s, 'superficie', 4.5],
  ]),
  ['linha-forte', 'superficie', 3],
  ['linha-forte', 'papel', 3],
  ...[1, 2, 3, 4, 5].map((n) => [`serie-${n}`, 'superficie', 3]),
]

function verificarTokens() {
  const app = join(RAIZ, 'src/app/globals.css')
  const migrado = existsSync(app) && readFileSync(app, 'utf8').includes('--color-azul-sobre')
  const fonte = migrado ? app : join(SKILL, 'referencias/tokens.css')
  const css = readFileSync(fonte, 'utf8')
  const claro = lerCores(css, '@theme {')
  const temas = { claro, escuro: { ...claro, ...lerCores(css, '\n.dark {') } }
  let falhas = 0
  for (const [tema, cores] of Object.entries(temas)) {
    for (const [frente, fundo, minimo] of PARES) {
      if (!cores[frente] || !cores[fundo]) {
        falhas++
        console.log(`${tema}: token ausente em ${frente}/${fundo}`)
        continue
      }
      const valor = contraste(cores[frente], cores[fundo])
      if (valor < minimo) {
        falhas++
        console.log(`${tema}: ${frente} sobre ${fundo} = ${valor.toFixed(2)}, mínimo ${minimo}`)
      }
    }
  }
  console.log(`Contraste (${relative(RAIZ, fonte)}): ${falhas ? `${falhas} falha(s).` : 'ok.'}`)
  if (!migrado) console.log('Aviso: globals.css ainda está na v2. Veja referencias/repaginar.md.')
  return falhas
}

const falhas = verificarTokens() + (args.includes('--tokens') ? 0 : verificarCodigo())
process.exit(falhas ? 1 : 0)
