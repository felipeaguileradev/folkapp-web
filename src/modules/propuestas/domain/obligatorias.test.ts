import { describe, expect, it } from "vitest";
import {
  armarObligatoriasPortal,
  prendaCubreObligatoria,
} from "./obligatorias";

const item = (id: string, cuadroId: string, nombrePrenda: string, categoria = "Tocado", orden = 0) => ({
  id,
  cuadroId,
  categoria,
  nombrePrenda,
  orden,
});

const prenda = (id: string, cuadroId: string, nombre: string, categoria = "Tocado") => ({
  id,
  cuadroId,
  nombre,
  categoria,
  cuadrosAdicionales: [] as string[],
  codigo: `C-${id}`,
});

const anotacion = (
  id: string,
  cuadroId: string,
  nombre: string,
  categoria = "Tocado",
  prendaExistenteId: string | null = null,
) => ({ id, cuadroId, nombre, categoria, prendaExistenteId });

describe("armarObligatoriasPortal", () => {
  it("marca tiene / revisión / falta", () => {
    const result = armarObligatoriasPortal({
      cuadrosActivos: ["c1"],
      items: [
        item("i1", "c1", "Boina", "Tocado", 0),
        item("i2", "c1", "Faja", "Accesorio", 1),
        item("i3", "c1", "Botas", "Calzado", 2),
      ],
      prendas: [prenda("p1", "c1", "boina")],
      vinculos: {},
      anotacionesPendientes: [anotacion("a1", "c1", "Faja ", "Accesorio")],
    });

    expect(result.map((o) => [o.id, o.estado, o.detalle])).toEqual([
      ["i1", "tiene", "C-p1"],
      ["i2", "revision", "Faja "],
      ["i3", "falta", null],
    ]);
  });

  it("una anotación de prenda existente vinculada cubre la obligatoria aunque tenga otro nombre", () => {
    const result = armarObligatoriasPortal({
      cuadrosActivos: ["c1"],
      items: [item("i1", "c1", "Chupalla")],
      prendas: [],
      vinculos: { p9: ["i1"] },
      anotacionesPendientes: [anotacion("a1", "c1", "Sombrero huaso", "Tocado", "p9")],
    });
    expect(result[0].estado).toBe("revision");
  });

  it("una anotación cubre a lo más una obligatoria", () => {
    const result = armarObligatoriasPortal({
      cuadrosActivos: ["c1", "c2"],
      items: [item("i1", "c1", "Boina"), item("i2", "c2", "Boina")],
      prendas: [],
      vinculos: {},
      anotacionesPendientes: [anotacion("a1", "c1", "Boina")],
    });
    expect(result.map((o) => o.estado)).toEqual(["revision", "falta"]);
  });
});

describe("prendaCubreObligatoria", () => {
  const boina = item("i1", "c1", "Boina");
  const delCuadro = new Set(["i1", "i2"]);

  it("por vínculo explícito", () => {
    expect(
      prendaCubreObligatoria(prenda("p1", "c9", "Otra cosa"), boina, { p1: ["i1"] }, delCuadro),
    ).toBe(true);
  });

  it("por nombre, categoría y cuadro", () => {
    expect(prendaCubreObligatoria(prenda("p1", "c1", " BOINA"), boina, {}, delCuadro)).toBe(true);
    expect(prendaCubreObligatoria(prenda("p1", "c2", "Boina"), boina, {}, delCuadro)).toBe(false);
    expect(prendaCubreObligatoria(prenda("p1", "c1", "Boina", "Accesorio"), boina, {}, delCuadro)).toBe(false);
  });

  it("no por nombre si está vinculada a otra obligatoria del cuadro", () => {
    expect(
      prendaCubreObligatoria(prenda("p1", "c1", "Boina"), boina, { p1: ["i2"] }, delCuadro),
    ).toBe(false);
  });
});
