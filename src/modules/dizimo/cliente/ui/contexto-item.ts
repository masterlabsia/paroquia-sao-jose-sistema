import type { ItemDizimista } from '../../dominio/cadastro'
import { MESES } from '../../dominio/competencia'

/** O que distingue duas pessoas de mesmo nome (M09). Vazio se nada foi informado. */
export const contextoDoItem = ({ bairro, aniversario }: ItemDizimista): string =>
  [bairro, aniversario && `aniversário em ${aniversario.dia} de ${MESES[aniversario.mes - 1]}`]
    .filter(Boolean)
    .join(' · ')
