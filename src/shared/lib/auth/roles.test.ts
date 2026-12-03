import { describe, expect, it } from "vitest";
import { getRoleFromUser, homePathForRole } from "./roles";
import { createPropuestaSchema } from "../validations/propuesta.schema";

describe("getRoleFromUser", () => {
  it("lee el rol de app_metadata", () => {
    expect(getRoleFromUser({ app_metadata: { role: "bailarin" } })).toBe(
      "bailarin",
    );
    expect(getRoleFromUser({ app_metadata: { role: "admin" } })).toBe("admin");
  });

  it("sin rol (o con uno desconocido) asume encargado, igual que la DB", () => {
    expect(getRoleFromUser({ app_metadata: {} })).toBe("encargado");
    expect(getRoleFromUser({ app_metadata: { role: "otro" } })).toBe(
      "encargado",
    );
  });

  it("envía al bailarín a su portal y al staff al dashboard", () => {
    expect(homePathForRole("bailarin")).toBe("/mis-prendas");
    expect(homePathForRole("encargado")).toBe("/dashboard");
  });
});

describe("createPropuestaSchema", () => {
  const base = {
    nombre: "  Chupalla ",
    cuadroId: "6f1c1c4e-8a8e-4d5e-9c3a-1b2c3d4e5f60",
    genero: "Masculino",
    categoria: "Tocado",
    propietario: "Personal",
  };

  it("normaliza textos vacíos a null y recorta el nombre", () => {
    const parsed = createPropuestaSchema.parse({ ...base, color: "  " });
    expect(parsed.nombre).toBe("Chupalla");
    expect(parsed.color).toBeNull();
    expect(parsed.tallaONumero).toBeNull();
  });

  it("rechaza nombre vacío o cuadro inválido", () => {
    expect(createPropuestaSchema.safeParse({ ...base, nombre: " " }).success).toBe(false);
    expect(createPropuestaSchema.safeParse({ ...base, cuadroId: "x" }).success).toBe(false);
  });
});
