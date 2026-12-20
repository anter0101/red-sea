'use client';

import { useMemo, useState } from 'react';

import { usePermissions } from '@/hooks/auth/use-permissions';
import { useDashboardModuleCounts } from '@/features/dashboard/api/use-module-counts';
import { useGetAccountingDashboard } from '@/features/dashboard/api/get-accounting-dashboard';
import { AccountingKpiStrip } from '@/features/dashboard/components/accounting-kpi-strip';
import { AttentionQueue } from '@/features/dashboard/components/attention-queue';
import { DashboardToolbar } from '@/features/dashboard/components/dashboard-toolbar';
import { JourneyPipeline } from '@/features/dashboard/components/journey-pipeline';
import { ModulesInfoGrid } from '@/features/dashboard/components/modules-info-grid';
import { OpsKpiStrip } from '@/features/dashboard/components/ops-kpi-strip';
import {
  getDashboardDateRange,
  type DashboardRangePreset,
} from '@/features/dashboard/utils/date-range';
import { useGetCarStats } from '@/features/cars/api/get-car-stats';
import { useGetDriverAssistantStats } from '@/features/driver-assistants/api/get-assistant-stats';
import { useGetDriverStats } from '@/features/drivers/api/get-driver-stats';
import { useGetTrailerStats } from '@/features/trailers/api/get-trailer-stats';
import { useGetJourneyStats } from '@/features/trips/api/get-journey-stats';

export default function AdminHomePage() {
  const { can } = usePermissions();
  const [range, setRange] = useState<DashboardRangePreset>('today');
  const dateParams = useMemo(() => getDashboardDateRange(range), [range]);

  const journeyQuery = useGetJourneyStats(
    can('trips')
      ? { createdAtFrom: dateParams.createdAtFrom, createdAtTo: dateParams.createdAtTo }
      : undefined,
  );
  const accountingQuery = useGetAccountingDashboard(
    { dateFrom: dateParams.dateFrom, dateTo: dateParams.dateTo },
    can('accounting'),
  );
  const driversQuery = useGetDriverStats(can('drivers'));
  const assistantsQuery = useGetDriverAssistantStats(can('driverAssistants'));
  const carsQuery = useGetCarStats(can('cars'));
  const trailersQuery = useGetTrailerStats(can('trailers'));
  const moduleCounts = useDashboardModuleCounts({
    partners: can('partners'),
    clients: can('clients'),
    branches: can('branches'),
    suppliers: can('suppliers'),
    gps: can('gps'),
    office: can('office'),
    warehouse: can('warehouse'),
  });

  const kpiLoading =
    journeyQuery.isLoading ||
    driversQuery.isLoading ||
    carsQuery.isLoading ||
    trailersQuery.isLoading;

  return (
    <div className="flex flex-col gap-8 p-4 md:p-6 max-w-[1400px] mx-auto w-full">
      <DashboardToolbar range={range} onRangeChange={setRange} />

      {can('accounting') && (
        <AccountingKpiStrip totals={accountingQuery.data} isLoading={accountingQuery.isLoading} />
      )}

      {can(['trips', 'drivers', 'cars', 'trailers']) && (
        <OpsKpiStrip
          journeyStats={journeyQuery.data}
          driverStats={driversQuery.data}
          carStats={carsQuery.data}
          trailerStats={trailersQuery.data}
          isLoading={kpiLoading}
        />
      )}

      {can('trips') && (
        <JourneyPipeline journeyStats={journeyQuery.data} isLoading={journeyQuery.isLoading} />
      )}

      <ModulesInfoGrid
        canView={(module) => can(module)}
        driverStats={driversQuery.data}
        assistantStats={assistantsQuery.data}
        carStats={carsQuery.data}
        trailerStats={trailersQuery.data}
        partnersCount={moduleCounts.partnersCount}
        clientsCount={moduleCounts.clientsCount}
        branchesCount={moduleCounts.branchesCount}
        warehouseTotal={moduleCounts.warehouseTotal}
        lowStockCount={moduleCounts.lowStockCount}
        suppliersCount={moduleCounts.suppliersCount}
        gpsCount={moduleCounts.gpsCount}
        custodyActiveCount={moduleCounts.custodyActiveCount}
        officePendingCount={moduleCounts.officePendingCount}
      />

      <AttentionQueue
        officePendingCount={moduleCounts.officePendingCount}
        lowStockCount={moduleCounts.lowStockCount}
      />
    </div>
  );
}
