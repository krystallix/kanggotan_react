import { getSendersWithArwahs } from '@/lib/supabase/queries-server'
import {
    getActiveHaulHijriYear,
    getAvailableHaulHijriYears,
} from '@/lib/haul/server'
import { formatHijriYear, normalizeToHijriYear } from '@/types/haul-order'
import HaulTable from "@/app/haul-massal/haul-table";
import { HaulPagination } from "@/app/haul-massal/haul-pagination";
import { Suspense } from "react";
import HaulTableSkeleton from "@/app/haul-massal/haul-table-skeleton";
import DashLayout from "@/components/layout/dash-layout";
import { Metadata } from 'next';
import HaulFilters from '@/app/haul-massal/haul-filter';


export const metadata: Metadata = {
    title: 'Haul Massal - Dashboard',
    description: 'Kelola data pengirim dan arwah untuk haul massal',
};

type PageProps = {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}


async function HaulData({ year, page, pageSize, search }: {
    year: number;
    page: number;
    pageSize: number;
    search: string;
}) {
    const OFFSET = (page - 1) * pageSize

    const response = await getSendersWithArwahs(year, page, pageSize, search)
    const data = response?.data?.flatMap((item, senderIdx) =>
        item.arwahs?.map((arwah, idx) => ({
            no: OFFSET + senderIdx + 1,
            id: item.id,
            name: item.sender,
            address: item.address,
            isMainRow: idx === 0 ? true : false,
            index: idx + 1,
            arwahId: arwah.id,
            arwahName: arwah.name,
            arwahAddress: arwah.address,
            groupColor: senderIdx % 2 === 0 ? "bg-input/20" : "",
        })) || []
    ) || []

    const total = response.total
    const totalPages = Math.max(1, Math.ceil(total / response.page_size))

    return (
        <>
            <HaulTable data={data} variant="dashboard" />
            <div className="flex my-4 justify-end">
                <HaulPagination currentPage={page} totalPages={totalPages} />
            </div>
        </>
    )
}

export default async function HaulDashboardPage({ searchParams }: PageProps) {
    const params = await searchParams
    const [activeHijriYear, years] = await Promise.all([
        getActiveHaulHijriYear(),
        getAvailableHaulHijriYears(),
    ])
    const rawYear =
        typeof params.hijri === 'string'
            ? params.hijri
            : typeof params.year === 'string'
                ? params.year
                : undefined
    const HIJRI_YEAR = rawYear
        ? normalizeToHijriYear(rawYear, activeHijriYear)
        : activeHijriYear
    const PAGE = params.page ? Number(params.page) : 1
    const PAGESIZE = params.page_size ? Number(params.page_size) : 50
    const SEARCH = params.search ? String(params.search) : ""

    const response = await getSendersWithArwahs(HIJRI_YEAR, PAGE, PAGESIZE, SEARCH)

    return (
        <DashLayout>
            <div className='px-10 py-4'>

                <div className="mb-6">
                    <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                        Haul Massal {formatHijriYear(HIJRI_YEAR)}
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Kelola data pengirim dan arwah untuk acara haul massal
                    </p>
                </div>


                <HaulFilters
                    years={years}
                    selectedYear={HIJRI_YEAR}
                    totalResults={response?.total}
                    search={SEARCH}
                />


                <div className="bg-card rounded-lg border shadow-sm">
                    <Suspense
                        key={`${HIJRI_YEAR}-${PAGE}-${SEARCH}`}
                        fallback={<HaulTableSkeleton />}
                    >
                        <HaulData
                            year={HIJRI_YEAR}
                            page={PAGE}
                            pageSize={PAGESIZE}
                            search={SEARCH}
                        />
                    </Suspense>
                </div>
            </div>
        </DashLayout>
    )
}
