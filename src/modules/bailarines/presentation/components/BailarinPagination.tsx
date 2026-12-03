"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { useListadoUrl } from "../hooks/useListadoUrl";

interface BailarinPaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  total: number;
}

export function BailarinPagination({
  currentPage,
  totalPages,
  pageSize,
  total,
}: BailarinPaginationProps) {
  const { actualizar } = useListadoUrl();

  const goToPage = (page: number) => {
    actualizar({ page: page > 1 ? String(page) : undefined });
  };

  const desde = Math.min((currentPage - 1) * pageSize + 1, total);
  const hasta = Math.min(currentPage * pageSize, total);

  return (
    <div className="flex items-center justify-between">
      <p className="text-sm text-muted-foreground tabular-nums">
        Mostrando {desde}–{hasta} de {total}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPages}
          >
            Siguiente
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
