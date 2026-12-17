import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mutate = jest.fn();
let settings: Record<string, unknown>;

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/hooks/base/get-one', () => ({
  useGetOne: () => ({ data: settings, isPending: false }),
}));
jest.mock('@/hooks/base/update', () => ({
  usePut: () => ({ mutate, isPending: false }),
}));

import { CompanySettingsForm } from '../company-settings-form';

const base = {
  id: 1,
  name: 'Red Sea',
  taxCard: '758',
  commercialRegister: '220',
  invoiceStartNumber: null,
  invoiceNextNumber: null,
  invoiceNumberLocked: false,
};
const numberInput = () => screen.getByLabelText('invoiceStartNumber');

describe('CompanySettingsForm invoice serial', () => {
  beforeEach(() => {
    mutate.mockClear();
    settings = base;
  });

  it('saves a new starting number only after confirmation', async () => {
    render(<CompanySettingsForm />);

    fireEvent.change(numberInput(), { target: { value: '1001' } });
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));
    expect(mutate).toHaveBeenCalledWith({
      data: expect.objectContaining({ invoiceStartNumber: 1001 }),
    });
  });

  it('rejects anything but a positive whole number', async () => {
    render(<CompanySettingsForm />);

    fireEvent.change(numberInput(), { target: { value: 'INV-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    expect(await screen.findByText('invoiceStartNumberInvalid')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('disables a locked number and saves the header without asking', async () => {
    settings = {
      ...base,
      invoiceStartNumber: 1001,
      invoiceNextNumber: 1004,
      invoiceNumberLocked: true,
    };
    render(<CompanySettingsForm />);

    expect(numberInput()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
