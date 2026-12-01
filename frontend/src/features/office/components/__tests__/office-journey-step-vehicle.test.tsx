import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import {
  emptyOfficeJourneyValues,
  type OfficeJourneyFormValues,
} from '../../types/office-journey-schema';
import OfficeJourneyStepVehicle from '../office-journey-step-vehicle';

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/components/common/select-with-actions', () => ({
  __esModule: true,
  default: () => <div />,
}));

function Harness({
  values,
  onNext,
}: {
  values: Partial<OfficeJourneyFormValues>;
  onNext: () => void;
}) {
  const form = useForm<OfficeJourneyFormValues>({
    defaultValues: { ...emptyOfficeJourneyValues, vehicleMode: 'COMPANY_CAR', ...values },
  });
  return (
    <OfficeJourneyStepVehicle
      form={form}
      vehicleMode="COMPANY_CAR"
      cars={[]}
      trailers={[]}
      drivers={[]}
      driverAssistants={[]}
      isGetDriverAssistantsPending={false}
      onNext={onNext}
      onPrevious={jest.fn()}
    />
  );
}

describe('OfficeJourneyStepVehicle', () => {
  it('stays on the step and shows an error when the trailer is missing', async () => {
    const onNext = jest.fn();
    render(<Harness values={{ carId: '2', driverId: '1' }} onNext={onNext} />);

    fireEvent.click(screen.getByText('form.next'));

    expect(await screen.findByText('المقطورة مطلوبة')).toBeTruthy();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('continues when car, trailer and driver are selected', async () => {
    const onNext = jest.fn();
    render(<Harness values={{ carId: '2', trailerId: '3', driverId: '1' }} onNext={onNext} />);

    fireEvent.click(screen.getByText('form.next'));

    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
  });
});
