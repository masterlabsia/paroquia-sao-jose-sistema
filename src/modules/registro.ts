// Único ponto que reúne os manifestos.
//
// Vive em `modules/` e não em `lib/` por causa da regra 6 das dependências:
// `lib/` nunca importa de `modules/`. `lib/auth/navegacao.ts` só oferece o tipo
// e funções puras que recebem esta lista por parâmetro.
//
// O plano §3.2 promete que "um módulo novo não toca em nenhum arquivo
// compartilhado". Este arquivo é a exceção honesta: são oito linhas de import,
// e `tests/arquitetura/manifestos.test.ts` falha se existir um `modulo.ts` que
// não esteja aqui. A garantia continua de pé; ela só é dada por teste em vez de
// por mágica de runtime — glob não sobrevive ao bundler.

import type { ManifestoModulo } from '@/lib/auth/navegacao'

import { modulo as acaoSocial } from '@/modules/acao-social/modulo'
import { modulo as admin } from '@/modules/admin/modulo'
import { modulo as dizimo } from '@/modules/dizimo/modulo'
import { modulo as eventos } from '@/modules/eventos/modulo'
import { modulo as financeiro } from '@/modules/financeiro/modulo'
import { modulo as pessoas } from '@/modules/pessoas/modulo'
import { modulo as processos } from '@/modules/processos/modulo'
import { modulo as sacramentos } from '@/modules/sacramentos/modulo'

export const MODULOS: readonly ManifestoModulo[] = [
  pessoas,
  sacramentos,
  processos,
  dizimo,
  financeiro,
  acaoSocial,
  eventos,
  admin,
] as const
