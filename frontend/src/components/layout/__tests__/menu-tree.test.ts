import type { SideMenuItem } from '@/utils/icons';

import { menuOrderKeys, reorderMenu } from '../menu-tree';

const items: SideMenuItem[] = [
  { key: 'trips', alt: 'Trips', href: '/trips' },
  { key: 'cars', alt: 'Cars', href: '/cars' },
  {
    key: 'office',
    alt: 'Office',
    href: '/office',
    subItems: [
      { alt: 'issue', href: '/office/issue' },
      { alt: 'policy', href: '/office/policy' },
    ],
  },
];

describe('reorderMenu', () => {
  it('moves a top-level item', () => {
    expect(reorderMenu(items, 'office', 'trips').map((i) => i.key)).toEqual([
      'office',
      'trips',
      'cars',
    ]);
  });

  it('moves a sub-item inside its group only', () => {
    const result = reorderMenu(items, '/office/policy', '/office/issue');
    expect(result[2].subItems?.map((s) => s.href)).toEqual(['/office/policy', '/office/issue']);
    expect(result.map((i) => i.key)).toEqual(['trips', 'cars', 'office']);
  });

  it('ignores a drop between different lists', () => {
    expect(reorderMenu(items, '/office/issue', 'trips')).toEqual(items);
  });
});

describe('menuOrderKeys', () => {
  it('lists top-level keys then sub-item hrefs', () => {
    expect(menuOrderKeys(items)).toEqual([
      'trips',
      'cars',
      'office',
      '/office/issue',
      '/office/policy',
    ]);
  });
});
