import { render, screen } from '@testing-library/react';

import { Can } from '../can';

const mockPermissions = jest.fn();
jest.mock('@/hooks/auth/use-permissions', () => ({
  usePermissions: () => mockPermissions(),
}));

const withKeys = (keys: string[] | undefined) => ({
  can: (module: string | string[], action = 'view') =>
    keys === undefined
      ? true
      : (Array.isArray(module) ? module : [module]).some((m) => keys.includes(`${m}:${action}`)),
});

describe('<Can>', () => {
  it('renders children with the permission', () => {
    mockPermissions.mockReturnValue(withKeys(['cars:view', 'cars:edit']));
    render(
      <Can module="cars" action="edit">
        <button>edit</button>
      </Can>,
    );
    expect(screen.getByText('edit')).toBeTruthy();
  });

  it('hides children without it and shows the fallback', () => {
    mockPermissions.mockReturnValue(withKeys(['cars:view']));
    render(
      <Can module="cars" action="delete" fallback={<span>nope</span>}>
        <button>delete</button>
      </Can>,
    );
    expect(screen.queryByText('delete')).toBeNull();
    expect(screen.getByText('nope')).toBeTruthy();
  });

  it('shows everything for old sessions without a list', () => {
    mockPermissions.mockReturnValue(withKeys(undefined));
    render(
      <Can module="cars" action="delete">
        <button>delete</button>
      </Can>,
    );
    expect(screen.getByText('delete')).toBeTruthy();
  });
});
