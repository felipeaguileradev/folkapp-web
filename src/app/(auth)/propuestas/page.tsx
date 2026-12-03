import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { RevisionPropuestasPage } from "@/modules/propuestas/presentation/pages/RevisionPropuestasPage";

export const dynamic = "force-dynamic";

export default function Page() {
  if (!isFeatureEnabled("propuestas")) return notFound();
  return <RevisionPropuestasPage />;
}
