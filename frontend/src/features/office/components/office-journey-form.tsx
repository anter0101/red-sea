'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { DraftBanner } from '@/components/common/draft-banner';
import { Button } from '@/components/ui/button';
import { MultiStepForm, type Step } from '@/components/ui/stepper';
import { policyDraftKey, PolicyForm } from '@/features/trips/components/policy-from';
import { PrintDialog } from '@/features/trips/components/print-dialog';
import type { ITripPolicyInfo } from '@/features/trips/types/policy';
import { useFormDraft, useWizardDraft } from '@/hooks/use-form-draft';

import { useCreateJourneyWithPolicy } from '../api/create-journey-with-policy';
import { type VehicleMode, vehicleModeToSlug } from '../enums/vehicle-mode';
import { useOfficeJourneyForm } from '../hooks/use-office-journey-form';
import { buildOfficeJourneyPayload } from '../types/office-journey-schema';

import OfficeJourneyStepCustody from './office-journey-step-custody';
import OfficeJourneyStepTrip from './office-journey-step-trip';
import OfficeJourneyStepVehicle from './office-journey-step-vehicle';

interface OfficeJourneyFormProps {
  vehicleMode: VehicleMode;
  /** Admin combined flow: adds a policy step and saves the journey and policy together. */
  withPolicy?: boolean;
}

export default function OfficeJourneyForm({
  vehicleMode,
  withPolicy = false,
}: OfficeJourneyFormProps) {
  const t = useTranslations('office');
  const router = useRouter();
  const { data: session } = useSession();
  const [currentStep, setCurrentStep] = useState(0);
  const [printJourneyId, setPrintJourneyId] = useState<number | null>(null);
  // Set once the journey is saved, so the filled form can't be submitted a second time.
  const [savedJourneyId, setSavedJourneyId] = useState<number | null>(null);
  const [savedDelegateNumber, setSavedDelegateNumber] = useState<string | null>(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);

  const handleCreated = (journeyId: number, delegateNumber?: string) => {
    setSavedJourneyId(journeyId);
    setSavedDelegateNumber(delegateNumber ?? null);
    setPrintJourneyId(journeyId);
  };

  // Admins go straight from the saved journey to its policy form (one flow, no separate delegation step).
  const isAdmin = session?.user?.role?.toUpperCase() === 'ADMIN';

  const handlePrintDialogClose = (open: boolean) => {
    if (!open) {
      const createdId = printJourneyId;
      setPrintJourneyId(null);
      if (withPolicy && createdId) {
        // The trips list, filtered to the journey just created, so it is easy to find and check.
        router.push(
          savedDelegateNumber
            ? `/trips?search=${encodeURIComponent(savedDelegateNumber)}&page=1`
            : '/trips',
        );
        return;
      }
      router.push(isAdmin && createdId ? `/office/policy/${createdId}` : '/office');
    }
  };

  const {
    form,
    onSubmit,
    isSubmitting,
    cars,
    trailers,
    drivers,
    clients,
    officeCustody,
    isCustodyAmountPending,
    driverAssistants,
    isGetDriverAssistantsPending,
    transportSuppliers,
    isAdmin: pickCustodyEmployee,
  } = useOfficeJourneyForm(vehicleMode, handleCreated);

  // Shared by the plain and the combined flow: asking for custody returns to the plain one.
  const draftKey = `office-journey:${vehicleMode}`;
  const journeyDraft = useFormDraft({ formKey: draftKey, form });
  const stepDraft = useWizardDraft<{ pendingCustody?: boolean }>(`${draftKey}:step`);
  const { clear: clearPolicyDraft } = useWizardDraft(policyDraftKey(vehicleMode), withPolicy);
  const [stepRestored, setStepRestored] = useState(false);

  useEffect(() => {
    if (stepRestored || stepDraft.draft === null) {
      return;
    }
    setStepRestored(true);
    if (!stepDraft.draft) {
      return;
    }
    setCurrentStep(Math.min(Math.max(stepDraft.draft.step ?? 0, 0), 2));
    setRestoredFromDraft(!!stepDraft.draft.meta?.pendingCustody);
  }, [stepDraft.draft, stepRestored]);

  // The policy step holds its own form, so only the journey steps are resumed.
  const { save: saveStep } = stepDraft;
  useEffect(() => {
    if (!stepRestored || savedJourneyId !== null) {
      return;
    }
    saveStep(Math.min(currentStep, 2), { pendingCustody: restoredFromDraft });
  }, [currentStep, restoredFromDraft, saveStep, stepRestored, savedJourneyId]);

  const { clear: clearJourneyDraft } = journeyDraft;
  const { clear: clearStepDraft } = stepDraft;
  useEffect(() => {
    if (savedJourneyId === null) {
      return;
    }
    clearJourneyDraft();
    clearStepDraft();
    clearPolicyDraft();
  }, [savedJourneyId, clearJourneyDraft, clearStepDraft, clearPolicyDraft]);

  const startOver = () => {
    journeyDraft.discard();
    stepDraft.clear();
    clearPolicyDraft();
    setRestoredFromDraft(false);
    setCurrentStep(0);
  };

  const saveDraftBeforeCustodyRequest = () => {
    journeyDraft.saveNow();
    stepDraft.save(2, { pendingCustody: true });
  };

  // The draft resumes on the trip step once the prices are uploaded on the client page.
  const goUploadClientPrices = (clientId: string) => {
    journeyDraft.saveNow();
    stepDraft.save(1, { pendingCustody: false });
    const returnTo = `/office/${withPolicy ? 'full/' : ''}${vehicleModeToSlug(vehicleMode)}`;
    toast.info(t('form.noPricesRedirect'));
    router.push(`/clients/${clientId}?importPrices=1&returnTo=${encodeURIComponent(returnTo)}`);
  };

  const lastStep = withPolicy ? 3 : 2;
  const goNext = () => setCurrentStep((prev) => Math.min(prev + 1, lastStep));
  const goPrevious = () => {
    if (currentStep === 0) {
      router.push('/office');
      return;
    }
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const createWithPolicy = useCreateJourneyWithPolicy();

  // Combined flow: the custody step moves on to the policy step instead of saving the journey alone.
  const onStepSubmit = form.handleSubmit(
    () => setCurrentStep(3),
    () => toast.error('يرجى تعبئة الحقول المطلوبة'),
  );

  const submitWithPolicy = (policy: ITripPolicyInfo) => {
    if (savedJourneyId !== null) {
      return;
    }
    const { journeyId, ...policyFields } = policy;
    void journeyId;
    createWithPolicy.mutate(
      { journey: buildOfficeJourneyPayload(form.getValues()), policy: policyFields },
      {
        onSuccess: (data) => {
          handleCreated(data.journey.id, data.journey.delegateNumber);
        },
      },
    );
  };

  const steps: Step[] = [
    {
      label: t('steps.vehicle'),
      description: t('steps.vehicleDescription'),
      content: (
        <OfficeJourneyStepVehicle
          form={form}
          vehicleMode={vehicleMode}
          cars={cars}
          trailers={trailers}
          drivers={drivers}
          driverAssistants={driverAssistants}
          isGetDriverAssistantsPending={isGetDriverAssistantsPending}
          onNext={goNext}
          onPrevious={goPrevious}
        />
      ),
    },
    {
      label: t('steps.trip'),
      description: t('steps.tripDescription'),
      content: (
        <OfficeJourneyStepTrip
          form={form}
          clients={clients}
          onMissingPrices={goUploadClientPrices}
          onNext={goNext}
          onPrevious={goPrevious}
        />
      ),
    },
    {
      label: t('steps.custody'),
      description: t('steps.custodyDescription'),
      content: (
        <OfficeJourneyStepCustody
          form={form}
          vehicleMode={vehicleMode}
          officeCustody={officeCustody}
          isCustodyAmountPending={isCustodyAmountPending}
          transportSuppliers={transportSuppliers}
          isSubmitting={isSubmitting || savedJourneyId !== null}
          restoredFromDraft={restoredFromDraft}
          onBeforeCustodyRequest={saveDraftBeforeCustodyRequest}
          isAdmin={pickCustodyEmployee}
          onPrevious={goPrevious}
          onSubmit={withPolicy ? onStepSubmit : onSubmit}
        />
      ),
    },
    ...(withPolicy
      ? [
          {
            label: 'البوليصة',
            description: 'بيانات البوليصة وتُحفظ مع الرحلة',
            content: (
              <div className="flex flex-col gap-4" dir="rtl">
                <div>
                  <Button type="button" variant="outline" onClick={() => setCurrentStep(2)}>
                    رجوع للعهدة
                  </Button>
                </div>
                <PolicyForm
                  mode="create"
                  vehicleMode={vehicleMode}
                  onPayload={submitWithPolicy}
                  clientId={form.watch('clientId')}
                  isSaving={createWithPolicy.isPending || savedJourneyId !== null}
                />
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <DraftBanner
        restoredAt={savedJourneyId === null ? journeyDraft.restoredAt : null}
        onStartOver={startOver}
        className="mb-4"
      />
      <MultiStepForm
        steps={steps}
        currentStep={currentStep}
        onStepChange={setCurrentStep}
        allowStepClick={false}
        className="w-full"
      />

      {printJourneyId !== null && (
        <PrintDialog open={true} onOpenChange={handlePrintDialogClose} journeyId={printJourneyId} />
      )}
    </>
  );
}
