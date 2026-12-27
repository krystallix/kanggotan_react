"use server";

import { getSendersWithArwahs } from '@/lib/supabase/queries-server';
import { normalizeToHijriYear } from '@/types/haul-order';

export async function exportHaulData(year: number, search: string = "") {
    const safeHijriYear = normalizeToHijriYear(year);
    const safeSearch = typeof search === "string" ? search.trim().slice(0, 100) : "";

    // Ambil semua data tanpa pagination (data arwah bersifat publik)
    const response = await getSendersWithArwahs(safeHijriYear, 1, 10000, safeSearch);

    const exportData = response?.data?.flatMap((item, senderIdx) =>
        item.arwahs?.map((arwah, idx) => ({
            "No": idx === 0 ? `${senderIdx + 1}.` : "",
            "Nama Pengirim": idx === 0 ? item.sender : "",
            "Alamat": idx === 0 ? item.address : "",
            "Nama Arwah": `${idx + 1}. ${arwah.name}`,
            "Makam": arwah.address,
        })) || []
    ) || [];

    return exportData;
}
