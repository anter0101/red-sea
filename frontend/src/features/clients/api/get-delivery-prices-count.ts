import client from '@/lib/client';
import { useQuery } from '@tanstack/react-query';

/**
 * How many delivery prices a client has, optionally for one delivery area. Uses the count-only
 * endpoint, which office employees may call: they cannot read the prices themselves.
 */
export const useGetDeliveryPricesCount = (
  clientId?: string | number | null,
  areaId?: string | number | null,
) => {
  const id = Number(clientId);
  const area = areaId === undefined ? undefined : Number(areaId);
  const enabled =
    Number.isInteger(id) && id > 0 && (area === undefined || (Number.isInteger(area) && area > 0));

  const { data, isPending, isError } = useQuery({
    queryKey: ['delivery-prices', String(id), 'count', area ?? 'all'],
    queryFn: async () => {
      const res = await client.get<{ count: number }>('/api/delivery-prices/count', {
        params: { clientId: id, ...(area ? { areaId: area } : {}) },
      });
      return Number(res.data?.count ?? 0);
    },
    enabled,
  });

  return {
    deliveryPricesCount: enabled ? data : undefined,
    isDeliveryPricesCountPending: enabled && isPending,
    isDeliveryPricesCountError: isError,
  };
};
