import { describe, expect, it } from "vitest";
import { getInitials } from "./bailarin-display";

describe("getInitials", () => {
  it("toma la inicial de las dos primeras palabras", () => {
    expect(getInitials("María José Pérez")).toBe("MJ");
  });

  it("ignora espacios repetidos o al borde", () => {
    expect(getInitials("  ana   soto ")).toBe("AS");
  });

  it("funciona con una sola palabra o una sola letra", () => {
    expect(getInitials("Valentina")).toBe("V");
    expect(getInitials("x")).toBe("X");
  });

  it("devuelve '?' si el nombre está vacío", () => {
    expect(getInitials("")).toBe("?");
    expect(getInitials("   ")).toBe("?");
  });

  it("no parte caracteres fuera del BMP", () => {
    expect(getInitials("😀 Ana")).toBe("😀A");
  });

  it("conserva tildes y ñ", () => {
    expect(getInitials("ángela ñuñez")).toBe("ÁÑ");
  });
});
