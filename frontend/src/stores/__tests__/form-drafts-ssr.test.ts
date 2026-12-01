/**
 * @jest-environment node
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

import { useDraftsHydrated } from '@/stores/form-drafts.store';

function Probe() {
  return createElement('span', null, String(useDraftsHydrated()));
}

describe('useDraftsHydrated on the server', () => {
  it('renders without localStorage (zustand attaches no persist API there)', () => {
    expect(renderToString(createElement(Probe))).toContain('false');
  });
});
