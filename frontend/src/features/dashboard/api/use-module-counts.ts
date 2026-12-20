'use client';

import { useGetPaginated } from '@/hooks/base/get-paginated';
import { mapWarehouseRow } from '@/features/warehouse/api/get-all';

/** Lightweight totalCount fetches for dashboard module cards. */
type Allowed = Partial<
  Record<
    'partners' | 'clients' | 'branches' | 'suppliers' | 'gps' | 'office' | 'warehouse',
    boolean
  >
>;

/** `allowed` switches a call off when the role has no view permission for it. */
export function useDashboardModuleCounts(allowed: Allowed = {}) {
  const on = (key: keyof Allowed) => allowed[key] !== false;
  const partners = useGetPaginated({
    endPoint: '/api/owners',
    enabled: on('partners'),
    queryKey: ['dashboard', 'partners-count'],
    params: { page: 1, pageSize: 1 },
  });
  const clients = useGetPaginated({
    endPoint: '/api/clients',
    enabled: on('clients'),
    queryKey: ['dashboard', 'clients-count'],
    params: { page: 1, pageSize: 1 },
  });
  const branches = useGetPaginated({
    endPoint: '/api/branches',
    enabled: on('branches'),
    queryKey: ['dashboard', 'branches-count'],
    params: { page: 1, pageSize: 1 },
  });
  const suppliers = useGetPaginated({
    endPoint: '/api/suppliers',
    enabled: on('suppliers'),
    queryKey: ['dashboard', 'suppliers-count'],
    params: { page: 1, pageSize: 1 },
  });
  const gps = useGetPaginated({
    endPoint: '/api/gps-devices',
    enabled: on('gps'),
    queryKey: ['dashboard', 'gps-count'],
    params: { page: 1, pageSize: 1 },
  });
  const custodyActive = useGetPaginated({
    endPoint: '/api/custodies',
    enabled: on('office'),
    queryKey: ['dashboard', 'custody-active'],
    params: { page: 1, pageSize: 1, status: 'ACTIVE' },
  });
  const officePending = useGetPaginated({
    endPoint: '/api/office-requests',
    enabled: on('office'),
    queryKey: ['dashboard', 'office-pending'],
    params: { page: 1, pageSize: 1, status: 'PENDING' },
  });
  const warehouse = useGetPaginated({
    endPoint: '/api/warehouses',
    enabled: on('warehouse'),
    queryKey: ['dashboard', 'warehouse'],
    params: { page: 1, pageSize: 100 },
  });

  const products = (warehouse.data?.data ?? []).map(mapWarehouseRow);
  const lowStockCount = products.filter((p) => p.quantity <= p.alertQuantity).length;

  return {
    partnersCount: partners.data?.totalCount ?? 0,
    clientsCount: clients.data?.totalCount ?? 0,
    branchesCount: branches.data?.totalCount ?? 0,
    suppliersCount: suppliers.data?.totalCount ?? 0,
    gpsCount: gps.data?.totalCount ?? 0,
    custodyActiveCount: custodyActive.data?.totalCount ?? 0,
    officePendingCount: officePending.data?.totalCount ?? 0,
    warehouseTotal: warehouse.data?.totalCount ?? 0,
    lowStockCount,
    isLoading:
      partners.isLoading ||
      clients.isLoading ||
      branches.isLoading ||
      suppliers.isLoading ||
      gps.isLoading ||
      custodyActive.isLoading ||
      officePending.isLoading ||
      warehouse.isLoading,
  };
}
