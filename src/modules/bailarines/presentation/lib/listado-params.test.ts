import { describe, expect, it } from "vitest";
import { parseListadoParams, tieneFiltrosActivos } from "./listado-params";

describe("parseListadoParams", () => {
  it("por defecto muestra activos, ordenados por nombre, en tarjetas, página 1", () => {
    expect(parseListadoParams(undefined)).toEqual({
      page: 1,
      filters: { activo: true },
      orden: "nombre",
      vista: "tarjetas",
    });
  });

  it("interpreta los valores de estado", () => {
    expect(parseListadoParams({ activo: "false" }).filters.activo).toBe(false);
    expect(parseListadoParams({ activo: "true" }).filters.activo).toBe(true);
    expect(parseListadoParams({ activo: "all" }).filters).not.toHaveProperty(
      "activo",
    );
  });

  it("sinCuadro tiene prioridad sobre cuadroId", () => {
    const { filters } = parseListadoParams({ sinCuadro: "1", cuadroId: "c1" });
    expect(filters.sinCuadro).toBe(true);
    expect(filters.cuadroId).toBeUndefined();
  });

  it("descarta valores inválidos de orden, vista, género y página", () => {
    const r = parseListadoParams({
      orden: "drop table",
      vista: "x",
      genero: "Otro",
      page: "-3",
    });
    expect(r.orden).toBe("nombre");
    expect(r.vista).toBe("tarjetas");
    expect(r.filters.genero).toBeUndefined();
    expect(r.page).toBe(1);
  });

  it("acepta orden y vista válidos", () => {
    const r = parseListadoParams({ orden: "prendas", vista: "tabla", page: "3" });
    expect(r).toMatchObject({ orden: "prendas", vista: "tabla", page: 3 });
  });

  it("recorta la búsqueda y la limita a 100 caracteres", () => {
    expect(parseListadoParams({ q: "  ana  " }).filters.q).toBe("ana");
    expect(parseListadoParams({ q: "a".repeat(150) }).filters.q).toHaveLength(
      100,
    );
    expect(parseListadoParams({ q: "   " }).filters.q).toBeUndefined();
  });
});

describe("tieneFiltrosActivos", () => {
  it("el estado por defecto (solo activos) no cuenta como filtro", () => {
    expect(tieneFiltrosActivos({ activo: true })).toBe(false);
  });

  it("ver todos o inactivos sí cuenta como filtro", () => {
    expect(tieneFiltrosActivos({})).toBe(true);
    expect(tieneFiltrosActivos({ activo: false })).toBe(true);
  });

  it("cualquier otro filtro cuenta", () => {
    expect(tieneFiltrosActivos({ activo: true, sinCuadro: true })).toBe(true);
    expect(tieneFiltrosActivos({ activo: true, q: "ana" })).toBe(true);
  });
});
