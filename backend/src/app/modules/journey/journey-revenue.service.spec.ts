import { BadRequestException } from '@nestjs/common';

import { PricingSheetKind } from 'src/core/enums/pricing-sheet-kind';
import { JourneyRevenueService } from './journey-revenue.service';

function build(options: { price?: unknown; client?: unknown } = {}) {
  const qb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(options.price ?? null),
  };
  const priceRepo = { createQueryBuilder: jest.fn(() => qb) };
  const client =
    'client' in options ? options.client : { id: 3, pricingSheetKind: PricingSheetKind.ARISH };
  const journeyRepo = { findOne: jest.fn().mockResolvedValue({ id: 90, client }) };
  const service = new JourneyRevenueService(priceRepo as never, journeyRepo as never, {} as never);
  return { service, qb };
}

const complete = {
  deliveryGovId: 1,
  deliveryAreaId: 4,
  bookWeight: 40,
  tripDate: '2026-12-02',
};

describe('JourneyRevenueService.assertPolicyCanEarnRevenue', () => {
  it.each([
    ['no governorate', { ...complete, deliveryGovId: undefined }, 'محافظة التسليم مطلوبة'],
    ['no area', { ...complete, deliveryAreaId: null }, 'منطقة التسليم مطلوبة'],
    ['no weight', { ...complete, bookWeight: undefined }, 'الوزن الدفتري لازم يكون أكبر من صفر'],
    ['zero weight', { ...complete, bookWeight: 0 }, 'الوزن الدفتري لازم يكون أكبر من صفر'],
  ])('rejects a policy with %s', async (_label, policy, message) => {
    const { service } = build({ price: { id: 1 } });
    await expect(service.assertPolicyCanEarnRevenue(90, policy)).rejects.toThrow(
      new BadRequestException(message),
    );
  });

  it('rejects when the client has no price for the area on the trip date', async () => {
    const { service, qb } = build({ price: null });
    await expect(service.assertPolicyCanEarnRevenue(90, complete)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(qb.andWhere).toHaveBeenCalledWith('price.area_id = :areaId', { areaId: 4 });
  });

  it('rejects a journey without a client', async () => {
    const { service } = build({ price: { id: 1 }, client: null });
    await expect(service.assertPolicyCanEarnRevenue(90, complete)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('accepts a policy whose client has a price for the area', async () => {
    const { service } = build({ price: { id: 1 } });
    await expect(service.assertPolicyCanEarnRevenue(90, complete)).resolves.toBeUndefined();
  });

  it('uses the policy date when there is no trip date', async () => {
    const { service, qb } = build({ price: { id: 1 } });
    await service.assertPolicyCanEarnRevenue(90, {
      ...complete,
      tripDate: undefined,
      policyDate: '2026-12-05',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(':onDate BETWEEN price.validFrom AND price.validTo', {
      onDate: '2026-12-05',
    });
  });
});
