import { DetailSkeleton } from "@/shared/components/ui/skeleton-loaders";

// Sin este archivo, al abrir un perfil se vería el esqueleto del listado
// (el loading.tsx de /bailarines también cubre esta ruta hija).
export default function Loading() {
  return <DetailSkeleton />;
}
