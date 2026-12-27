"use client";

import SearchInput from "@/components/search-input";
import { Button } from "@/components/ui/button";
import YearSelect from "@/components/year-select";
import { FileDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { exportHaulData } from "@/lib/supabase/actions";

type HaulFiltersProps = {
    years: number[];
    selectedYear: number;
    totalResults?: number;
    search?: string;
}

export default function HaulFilters({ years, selectedYear, totalResults, search = "" }: HaulFiltersProps) {
    const [isExporting, setIsExporting] = useState(false);

    const handleExport = async () => {
        setIsExporting(true);

        toast.promise(
            (async () => {
                try {
                    const data = await exportHaulData(selectedYear, search);

                    if (!data || data.length === 0) {
                        throw new Error("Tidak ada data untuk di-export");
                    }

                    const { default: writeXlsxFile } = await import("write-excel-file/browser");

                    const headerRow = [
                        { value: "No", fontWeight: "bold" as const },
                        { value: "Nama Pengirim", fontWeight: "bold" as const },
                        { value: "Alamat", fontWeight: "bold" as const },
                        { value: "Nama Arwah", fontWeight: "bold" as const },
                        { value: "Makam", fontWeight: "bold" as const },
                    ];

                    const bodyRows = data.map((row) => [
                        { type: String, value: row["No"] },
                        { type: String, value: row["Nama Pengirim"] },
                        { type: String, value: row["Alamat"] },
                        { type: String, value: row["Nama Arwah"] },
                        { type: String, value: row["Makam"] },
                    ]);

                    const filename = search
                        ? `Haul_Massal_${selectedYear}H_filtered.xlsx`
                        : `Haul_Massal_${selectedYear}H.xlsx`;

                    await writeXlsxFile(
                        [headerRow, ...bodyRows],
                        {
                            columns: [
                                { width: 6 },
                                { width: 26 },
                                { width: 30 },
                                { width: 32 },
                                { width: 26 },
                            ],
                            sheet: `Haul ${selectedYear} H`,
                        }
                    ).toFile(filename);

                    return { count: data.length, filename };
                } finally {
                    setIsExporting(false);
                }
            })(),
            {
                loading: "Mengekspor data...",
                success: (result) => `Berhasil export ${result.count} data ke ${result.filename}`,
                error: (err) => err.message || "Gagal export data",
            }
        );
    };

    return (
        <div className="flex flex-col sm:flex-row justify-between gap-3 sm:items-center my-6">
            <div className="flex-1 max-w-md">
                <SearchInput
                    totalResults={totalResults}
                    placeholder="Cari nama pengirim atau nama arwah..."
                />
            </div>
            <div className="flex items-center gap-2 shrink-0">
                <Button
                    type="button"
                    variant="outline"
                    onClick={handleExport}
                    disabled={isExporting}
                    className="rounded-xl active:scale-[0.98] transition-all duration-200"
                >
                    <FileDown className="size-4" />
                    <span>{isExporting ? "Mengekspor..." : "Export Excel"}</span>
                </Button>
                <YearSelect years={years} selectedYear={selectedYear} />
            </div>
        </div>
    );
}
