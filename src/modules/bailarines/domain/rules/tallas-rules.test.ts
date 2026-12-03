import { describe, expect, it } from "vitest";
import { tallasFaltantes } from "./tallas-rules";
import type { Tallas } from "../entities/bailarin.entity";

const completas: Tallas = {
  camisa: "M",
  pantalon: "40",
  sombrero: "57",
  calzado: "39",
  personalizados: [],
};

describe("tallasFaltantes", () => {
  it("no reporta nada si todas las tallas básicas están registradas", () => {
    expect(tallasFaltantes(completas)).toEqual([]);
  });

  it("reporta las tallas nulas en orden", () => {
    expect(
      tallasFaltantes({ ...completas, sombrero: null, calzado: null }),
    ).toEqual(["Sombrero", "Calzado"]);
  });

  it("trata los valores vacíos o con solo espacios como faltantes", () => {
    expect(tallasFaltantes({ ...completas, camisa: "  " })).toEqual(["Camisa"]);
  });

  it("ignora las tallas personalizadas", () => {
    expect(
      tallasFaltantes({
        ...completas,
        personalizados: [{ nombre: "Faja", valor: "" }],
      }),
    ).toEqual([]);
  });
});
