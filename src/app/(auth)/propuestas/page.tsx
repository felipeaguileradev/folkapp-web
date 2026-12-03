import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { RevisionPropuestasPage } from "@/modules/propuestas/presentation/pages/RevisionPropuestasPage";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { vista?: string };
}

export default function Page({ searchParams }: PageProps) {
  if (!isFeatureEnabled("propuestas")) return notFound();
  const vista = searchParams.vista === "revisadas" ? "revisadas" : "pendientes";
  return <RevisionPropuestasPage vista={vista} />;
}
