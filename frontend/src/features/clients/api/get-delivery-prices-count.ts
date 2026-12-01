import client from '@/lib/client';
import { useQuery } from '@tanstack/react-query';

/** How many delivery prices a client has, read from the list's total header (one row fetched). */
export const useGetDeliveryPricesCount = (clientId?: string | number | null) => {
  const id = Number(clientId);
  const enabled = Number.isInteger(id) && id > 0;

  const { data, isPending, isError } = useQuery({
    queryKey: ['delivery-prices', String(id), 'count'],
    queryFn: async () => {
      const res = await client.get('/api/delivery-prices', {
        params: { clientId: id, page: 1, pageSize: 1 },
      });
      return Number(res.headers['x-total-count'] ?? 0);
    },
    enabled,
  });

  return {
    deliveryPricesCount: enabled ? data : undefined,
    isDeliveryPricesCountPending: enabled && isPending,
    isDeliveryPricesCountError: isError,
  };
};
