import { describe, expect, it } from "vitest";
import {
  cuadroParaAgrupar,
  cuadrosDePrenda,
  normalizarCuadrosAdicionales,
  prendaUsaCuadro,
} from "./cuadros-prenda";

const zapatos = { cuadroId: "huaso", cuadrosAdicionales: ["chilote", "norte"] };

describe("prendaUsaCuadro", () => {
  it("reconoce el cuadro principal y los adicionales", () => {
    expect(prendaUsaCuadro(zapatos, "huaso")).toBe(true);
    expect(prendaUsaCuadro(zapatos, "chilote")).toBe(true);
    expect(prendaUsaCuadro(zapatos, "rapa-nui")).toBe(false);
  });

  it("tolera prendas sin adicionales", () => {
    expect(prendaUsaCuadro({ cuadroId: "huaso" }, "chilote")).toBe(false);
  });
});

describe("cuadrosDePrenda", () => {
  it("pone el principal primero y no repite", () => {
    expect(
      cuadrosDePrenda({
        cuadroId: "huaso",
        cuadrosAdicionales: ["chilote", "huaso", "chilote"],
      }),
    ).toEqual(["huaso", "chilote"]);
  });
});

describe("normalizarCuadrosAdicionales", () => {
  it("quita vacíos, duplicados y el principal manteniendo el orden", () => {
    expect(
      normalizarCuadrosAdicionales("huaso", [
        "norte",
        "",
        "huaso",
        "norte",
        "chilote",
      ]),
    ).toEqual(["norte", "chilote"]);
  });

  it("devuelve [] si no hay adicionales", () => {
    expect(normalizarCuadrosAdicionales("huaso", undefined)).toEqual([]);
  });
});

describe("cuadroParaAgrupar", () => {
  it("prefiere el principal si la persona participa en él", () => {
    expect(cuadroParaAgrupar(zapatos, ["norte", "huaso"])).toBe("huaso");
  });

  it("usa el primer adicional en que participa", () => {
    expect(cuadroParaAgrupar(zapatos, ["norte"])).toBe("norte");
  });

  it("vuelve al principal si no participa en ninguno", () => {
    expect(cuadroParaAgrupar(zapatos, ["rapa-nui"])).toBe("huaso");
  });
});
