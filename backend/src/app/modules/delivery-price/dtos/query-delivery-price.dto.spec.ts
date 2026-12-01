import { createLocalizedValidationPipe } from 'src/i18n/localized-validation.pipe';

import { DeliveryPriceQueryDTO } from './query-delivery-price.dto';

describe('DeliveryPriceQueryDTO', () => {
  it('keeps the filters through the global whitelist pipe', async () => {
    const pipe = createLocalizedValidationPipe();
    const query = (await pipe.transform(
      { clientId: '4', areaId: '12', priceTypeId: '1', page: '1', pageSize: '1' },
      { type: 'query', metatype: DeliveryPriceQueryDTO },
    )) as DeliveryPriceQueryDTO;

    expect(query).toMatchObject({ clientId: 4, areaId: 12, priceTypeId: 1 });
  });
});
