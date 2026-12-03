export type { Prenda, CreatePrendaDTO, UpdatePrendaDTO } from "./entities";
export { CodigoIdentificador } from "./value-objects";
export type { PrendaRepository, PrendaFilters } from "./ports";
export {
  cuadrosDePrenda,
  prendaUsaCuadro,
  normalizarCuadrosAdicionales,
  cuadroParaAgrupar,
} from "./rules";
