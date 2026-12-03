import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { BailarinesPage } from "@/modules/bailarines/presentation/pages/BailarinesPage";
import type { BailarinesSearchParams } from "@/modules/bailarines/presentation/lib/listado-params";

interface PageProps {
  searchParams: BailarinesSearchParams;
}

export default function Page({ searchParams }: PageProps) {
  if (!isFeatureEnabled("bailarines")) return notFound();
  return <BailarinesPage searchParams={searchParams} />;
}
