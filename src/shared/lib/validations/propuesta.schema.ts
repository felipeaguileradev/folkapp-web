import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null));

/** Prenda que anota un bailarín desde el portal */
export const createPropuestaSchema = z.object({
  nombre: z.string().trim().min(1, "Ingresa el nombre").max(100),
  cuadroId: z.string().uuid("Selecciona un cuadro"),
  genero: z.enum(["Masculino", "Femenino", "Unisex"]),
  categoria: z.enum([
    "Tocado",
    "Ropa superior",
    "Ropa inferior",
    "Calzado",
    "Accesorio",
    "Joyería",
  ]),
  propietario: z.enum(["Ballet", "Personal"]),
  color: optionalText(50),
  tallaONumero: optionalText(20),
  comentarios: optionalText(500),
});

export type CreatePropuestaInput = z.input<typeof createPropuestaSchema>;

/** Credenciales para crear el acceso de un bailarín */
export const accesoBailarinSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(72),
});

export const passwordSchema = accesoBailarinSchema.shape.password;
