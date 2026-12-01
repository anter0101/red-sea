import { resolveSafeOfficeReturnTo } from '../office-return-to';

describe('resolveSafeOfficeReturnTo', () => {
  it('allows office mode paths with or without locale', () => {
    expect(resolveSafeOfficeReturnTo('/office/nolon-car')).toBe('/office/nolon-car');
    expect(resolveSafeOfficeReturnTo('/ar/office/contract-car')).toBe('/ar/office/contract-car');
    expect(resolveSafeOfficeReturnTo('/en/office/company-car')).toBe('/en/office/company-car');
    expect(resolveSafeOfficeReturnTo('/office/full/company-car')).toBe('/office/full/company-car');
  });

  it('rejects unsafe or unrelated paths', () => {
    expect(resolveSafeOfficeReturnTo(null)).toBeNull();
    expect(resolveSafeOfficeReturnTo('https://evil.com')).toBeNull();
    expect(resolveSafeOfficeReturnTo('/office-requests')).toBeNull();
    expect(resolveSafeOfficeReturnTo('/office/../admin')).toBeNull();
    expect(resolveSafeOfficeReturnTo('/office/full/other')).toBeNull();
  });
});
