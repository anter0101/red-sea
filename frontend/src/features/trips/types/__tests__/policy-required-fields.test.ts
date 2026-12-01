import { tripPolicySchema } from '../activity-schema';

describe('tripPolicySchema required revenue fields', () => {
  it('rejects a policy without delivery governorate, area and book weight', () => {
    const result = tripPolicySchema.safeParse({ policyNo: 'POL-1' });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path[0]);
    expect(paths).toEqual(
      expect.arrayContaining(['deliveryGovId', 'deliveryAreaId', 'bookWeight']),
    );
  });

  it('rejects a zero book weight', () => {
    const result = tripPolicySchema.safeParse({
      deliveryGovId: '1',
      deliveryAreaId: '1',
      bookWeight: 0,
    });
    expect(result.success).toBe(false);
  });

  it('accepts a policy that can produce revenue', () => {
    const result = tripPolicySchema.safeParse({
      deliveryGovId: '1',
      deliveryAreaId: '1',
      bookWeight: '40',
    });
    expect(result.success).toBe(true);
  });
});
