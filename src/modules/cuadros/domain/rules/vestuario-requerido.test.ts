import { describe, expect, it } from "vitest";
import { armarVestuarioBailarin } from "./vestuario-requerido";

const item = (id: string, cuadroId: string, nombrePrenda: string, categoria = "Tocado", orden = 0) => ({
  id,
  cuadroId,
  categoria,
  nombrePrenda,
  orden,
});

const prenda = (
  id: string,
  cuadroId: string,
  nombre: string,
  categoria = "Tocado",
  cuadrosAdicionales: string[] = [],
) => ({ id, cuadroId, nombre, categoria, cuadrosAdicionales });

describe("armarVestuarioBailarin", () => {
  it("cubre un ítem con la prenda vinculada aunque el nombre no coincida", () => {
    const [seccion] = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: { huaso: [item("chupalla", "huaso", "Chupalla")] },
      prendas: [prenda("p1", "huaso", "Chupalla de paño negra")],
      vinculos: [{ prendaId: "p1", plantillaItemId: "chupalla" }],
    });

    expect(seccion.requeridos[0].prenda?.id).toBe("p1");
    expect(seccion.requeridos[0].via).toBe("vinculo");
    expect(seccion.cubiertos).toBe(1);
    expect(seccion.total).toBe(1);
    expect(seccion.otras).toEqual([]);
  });

  it("usa coincidencia de nombre y categoría como respaldo", () => {
    const [seccion] = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: {
        huaso: [item("chupalla", "huaso", "Chupalla"), item("botas", "huaso", "Botas", "Calzado")],
      },
      prendas: [prenda("p1", "huaso", "  chupalla ")],
      vinculos: [],
    });

    expect(seccion.requeridos[0]).toMatchObject({ via: "nombre", prenda: { id: "p1" } });
    expect(seccion.requeridos[1]).toMatchObject({ via: null, prenda: null });
    expect(seccion.cubiertos).toBe(1);
    expect(seccion.total).toBe(2);
  });

  it("no usa por nombre una prenda vinculada a otro ítem", () => {
    const [seccion] = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: {
        huaso: [item("a", "huaso", "Chupalla"), item("b", "huaso", "Sombrero")],
      },
      prendas: [prenda("p1", "huaso", "Chupalla")],
      vinculos: [{ prendaId: "p1", plantillaItemId: "b" }],
    });

    expect(seccion.requeridos.find((r) => r.item.id === "a")?.prenda).toBeNull();
    expect(seccion.requeridos.find((r) => r.item.id === "b")?.prenda?.id).toBe("p1");
  });

  it("una prenda cubre un solo ítem aunque coincida con dos", () => {
    const [seccion] = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: {
        huaso: [item("a", "huaso", "Pañuelo", "Accesorio", 0), item("b", "huaso", "Pañuelo", "Accesorio", 1)],
      },
      prendas: [prenda("p1", "huaso", "Pañuelo", "Accesorio")],
      vinculos: [],
    });

    expect(seccion.cubiertos).toBe(1);
  });

  it("una prenda compartida cubre ítems en cada cuadro en que se usa", () => {
    const secciones = armarVestuarioBailarin({
      cuadrosActivos: ["huaso", "chilote"],
      plantillasPorCuadro: {
        huaso: [item("h", "huaso", "Botas", "Calzado")],
        chilote: [item("c", "chilote", "Botas", "Calzado")],
      },
      prendas: [prenda("p1", "huaso", "Botas", "Calzado", ["chilote"])],
      vinculos: [
        { prendaId: "p1", plantillaItemId: "h" },
        { prendaId: "p1", plantillaItemId: "c" },
      ],
    });

    expect(secciones.map((s) => s.cubiertos)).toEqual([1, 1]);
  });

  it("muestra aparte las prendas que no cubren ningún ítem", () => {
    const secciones = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: { huaso: [item("chupalla", "huaso", "Chupalla")] },
      prendas: [
        prenda("p1", "huaso", "Chupalla"),
        prenda("p2", "huaso", "Pañuelo extra", "Accesorio"),
        prenda("p3", "pascuense", "Collar", "Joyería"),
      ],
      vinculos: [],
    });

    expect(secciones).toHaveLength(2);
    expect(secciones[0].cuadroId).toBe("huaso");
    expect(secciones[0].otras.map((p) => p.id)).toEqual(["p2"]);
    // Cuadro que el bailarín no baila: solo "otras", sin plantilla
    expect(secciones[1]).toMatchObject({ cuadroId: "pascuense", activo: false, total: 0 });
    expect(secciones[1].otras.map((p) => p.id)).toEqual(["p3"]);
  });

  it("incluye los cuadros activos aunque no tenga prendas ni plantilla", () => {
    const [seccion] = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: {},
      prendas: [],
      vinculos: [],
    });

    expect(seccion).toMatchObject({ cuadroId: "huaso", activo: true, total: 0, cubiertos: 0 });
  });

  it("ordena los requeridos por el orden de la plantilla", () => {
    const [seccion] = armarVestuarioBailarin({
      cuadrosActivos: ["huaso"],
      plantillasPorCuadro: {
        huaso: [item("b", "huaso", "Botas", "Calzado", 2), item("a", "huaso", "Chupalla", "Tocado", 1)],
      },
      prendas: [],
      vinculos: [],
    });

    expect(seccion.requeridos.map((r) => r.item.id)).toEqual(["a", "b"]);
  });
});
