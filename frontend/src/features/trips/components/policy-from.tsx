'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Resolver } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';

import { useGetAllAreasByGovernment } from '@/apis/areas/get-all-areas';
import { useGetAllGovernments } from '@/apis/governments/get-all-governments';
import { DraftBanner } from '@/components/common/draft-banner';
import { useGetDeliveryPricesCount } from '@/features/clients/api/get-delivery-prices-count';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useFormDraft } from '@/hooks/use-form-draft';
import client from '@/lib/client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';

import { useCreateTripPolicy } from '../api/create/create-policy';
import { useGetOneTrip } from '../api/get-one/get-one';
import { useGetOnePolicy } from '../api/get-one/get-one-policy';
import { useEditTripPolicy } from '../api/update/update-policy';
import { type TripPolicyFormValues, tripPolicySchema } from '../types/activity-schema';
import type { ITripPolicyInfo, ITripPolicyRes } from '../types/policy';
import {
  buildPolicyExpenses,
  hasDriverExpenses,
  POLICY_EXPENSE_FIELDS,
} from '../types/policy-expenses';
import { TripTransactionCategory } from '../types/transactions';

interface PolicyFormProps {
  journeyId?: number;
  mode: 'update' | 'create';
  onSaved?: () => void;
  /** Combined office flow: the journey does not exist yet, so hand the payload to the caller. */
  onPayload?: (payload: ITripPolicyInfo) => void;
  /** With `onPayload` the caller does the save, so its pending state drives the Save button. */
  isSaving?: boolean;
  /** Client of a journey that is not saved yet (combined office flow); otherwise the trip's client. */
  clientId?: string | number;
  /** Vehicle mode of the journey being created (used when there is no saved journey yet). */
  vehicleMode?: string;
}

const NO_AREA_PRICE_MESSAGE =
  'العميل ليس له سعر لمنطقة التسليم دي. اختر منطقة أخرى أو ارفع شيت أسعار العميل.';

/* ------------------------------ Default Values ----------------------------- */
const DEFAULT_VALUES: TripPolicyFormValues = {
  journeyId: undefined,
  deliveryAreaId: undefined,
  deliveryGovId: undefined,
  employeeId: undefined,
  policyNo: '',
  policyDate: '',
  loadingPermitNo: '',
  loadingDate: '',
  bookWeight: undefined,
  actualWeight: undefined,
  deliveryWeight: undefined,
  shortageQty: undefined,
  entryTimeFactory: '',
  exitTimeFactory: '',
  archiveNo: '',
  tripDate: '',
  tripDistance: undefined,
  policyFile: '',
  transportSupplierId: '',
  dieselFees: undefined,
  fuelLiters: undefined,
  cardFees: undefined,
  cardName: '',
  scaleFees: undefined,
  tipsFees: undefined,
};

function nextDay(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function toOptionalNumber(value?: string | number | null): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : undefined;
}

/* -------------------------- Map API → Form Values ------------------------- */
function mapPolicyToFormValues(policy: ITripPolicyRes): TripPolicyFormValues {
  return {
    deliveryGovId: policy.deliveryGov?.id != null ? String(policy.deliveryGov.id) : '',
    deliveryAreaId: policy.deliveryArea?.id != null ? String(policy.deliveryArea.id) : '',
    policyNo: policy.policyNo ?? '',
    policyDate: policy.policyDate ?? '',
    loadingPermitNo: policy.loadingPermitNo ?? '',
    loadingDate: policy.loadingDate ?? '',

    bookWeight: policy.bookWeight,
    actualWeight: policy.actualWeight,
    deliveryWeight: policy.deliveryWeight,
    shortageQty: policy.shortageQty,

    entryTimeFactory: policy.entryTimeFactory ?? '',
    exitTimeFactory: policy.exitTimeFactory ?? '',

    archiveNo: policy.archiveNo ?? '',
    tripDate: policy.tripDate ?? '',
    tripDistance: policy.tripDistance,
    policyFile: policy.attachments?.[0]?.fileName ?? '',

    dieselFees: policy.expenses?.dieselFees,
    fuelLiters: policy.expenses?.fuelLiters,
    cardFees: policy.expenses?.cardFees,
    cardName: policy.expenses?.cardName ?? '',
    scaleFees: policy.expenses?.scaleFees,
    tipsFees: policy.expenses?.tipsFees,
  };
}

/** The combined office flow saves the policy with the journey, so its draft follows that flow. */
export const policyDraftKey = (vehicleMode?: string) => `office-journey:${vehicleMode}:policy`;

/* --------------------------- Main Component ------------------------------- */
export const PolicyForm = ({
  journeyId,
  mode,
  onSaved,
  onPayload,
  isSaving = false,
  clientId,
  vehicleMode,
}: PolicyFormProps) => {
  const router = useRouter();

  /* ---------------------------- Data Fetching ----------------------------- */

  // The combined office flow has no journey yet, so there is no policy to fetch.
  const { policy, isGetPolicyPending } = useGetOnePolicy(journeyId ?? null, !!journeyId);
  const isPolicySettled = !journeyId || !isGetPolicyPending;
  const { tripResponse } = useGetOneTrip(journeyId ?? null, !!journeyId);

  const { createTripPolicyMutation, isCreateTripPolicyPending } = useCreateTripPolicy();
  const { editTripPolicyMutation, isEditTripPolicyLoading } = useEditTripPolicy(journeyId);

  const isEditMode = mode ? mode === 'update' : !!policy;
  const isSubmitting =
    isSaving || (isEditMode ? isEditTripPolicyLoading : isCreateTripPolicyPending);
  /* --------------------------- Form Init ---------------------------------- */
  const form = useForm<TripPolicyFormValues>({
    resolver: zodResolver(tripPolicySchema) as Resolver<TripPolicyFormValues>,
    defaultValues: DEFAULT_VALUES,
  });
  const deliveryGovId = form.watch('deliveryGovId');
  const deliveryAreaId = form.watch('deliveryAreaId');
  const { governments } = useGetAllGovernments();
  const { areas } = useGetAllAreasByGovernment(deliveryGovId || null);
  // Revenue comes from the client's price for the delivery area, so an area without one is blocked.
  const priceClientId = clientId || tripResponse?.client?.id;
  const { deliveryPricesCount: areaPricesCount } = useGetDeliveryPricesCount(
    priceClientId,
    deliveryAreaId || null,
  );
  const areaHasNoPrice = !!priceClientId && !!deliveryAreaId && areaPricesCount === 0;
  const ownerShip = tripResponse?.car?.ownerShip ?? vehicleMode;
  const needsTransportSupplier = ownerShip === 'NOLON_CAR' || ownerShip === 'CONTRACT_CAR';
  const tripSupplier = tripResponse?.transportsupplier?.id ? tripResponse.transportsupplier : null;
  const showExpenses = hasDriverExpenses(ownerShip);
  const postedExpenses = new Set(isEditMode ? (policy?.postedExpenses ?? []) : []);
  const suppliers = useQuery({
    queryKey: ['ledger-suppliers'],
    queryFn: async () => {
      const res = await client.get('/api/suppliers', { params: { page: 1, pageSize: 100 } });
      const rows = res.data?.data ?? res.data ?? [];
      return (Array.isArray(rows) ? rows : []) as Array<{
        id: number;
        name: string;
        type?: string;
      }>;
    },
    enabled: needsTransportSupplier && !tripSupplier,
  });

  /* --------------------------- Reset Form Logic --------------------------- */

  const delegateDate = tripResponse?.journey?.delegateDate?.slice(0, 10);
  const minPolicyDate = delegateDate ? nextDay(delegateDate) : undefined;

  useEffect(() => {
    if (isEditMode && policy) {
      form.reset(mapPolicyToFormValues(policy));
      return;
    }
    if (!isEditMode) {
      form.reset(DEFAULT_VALUES);
    }
  }, [isEditMode, policy, form]);

  // The reset above runs again when the policy request settles, so the draft is restored only
  // after that; restoring earlier gets wiped by the defaults.
  const draft = useFormDraft({
    formKey: onPayload ? policyDraftKey(vehicleMode) : `trips:${journeyId}:policy`,
    form,
    enabled: !isEditMode,
    ready: isPolicySettled,
  });

  /* ----------------------------- Submit Logic ----------------------------- */
  const onSubmit = (data: TripPolicyFormValues) => {
    const normalizedJourneyId = toOptionalNumber(journeyId);
    if (!onPayload && (!normalizedJourneyId || !Number.isInteger(normalizedJourneyId))) {
      toast.error('رقم الرحلة غير صالح');
      return;
    }

    if (delegateDate && data.policyDate && data.policyDate.slice(0, 10) <= delegateDate) {
      toast.error('تاريخ البوليصة لازم يكون بعد تاريخ إصدار التفويض');
      return;
    }

    if (needsTransportSupplier && !tripSupplier && !toOptionalNumber(data.transportSupplierId)) {
      toast.error('مورد النقل مطلوب للنولون والعقد');
      return;
    }

    if (areaHasNoPrice) {
      toast.error(NO_AREA_PRICE_MESSAGE);
      return;
    }

    const payload: ITripPolicyInfo = {
      journeyId: normalizedJourneyId as number,
      deliveryGovId: toOptionalNumber(data.deliveryGovId),
      deliveryAreaId: toOptionalNumber(data.deliveryAreaId),
      employeeId: toOptionalNumber(data.employeeId),
      policyNo: data.policyNo,
      policyDate: data.policyDate,
      loadingPermitNo: data.loadingPermitNo,
      loadingDate: data.loadingDate || undefined,
      bookWeight: data.bookWeight,
      actualWeight: data.actualWeight,
      deliveryWeight: data.deliveryWeight,
      shortageQty: data.shortageQty,
      entryTimeFactory: data.entryTimeFactory || undefined,
      exitTimeFactory: data.exitTimeFactory || undefined,
      archiveNo: data.archiveNo,
      tripDate: data.tripDate,
      tripDistance: data.tripDistance,
      policyFile: data.policyFile,
      transportSupplierId: tripSupplier ? undefined : toOptionalNumber(data.transportSupplierId),
      expenses: buildPolicyExpenses(data, ownerShip),
    };
    if (onPayload) {
      onPayload(payload);
      return;
    }
    if (isEditMode) {
      editTripPolicyMutation(
        {
          data: payload,
        },
        {
          onSuccess: () => {
            toast.success('تم تحديث البوليصة بنجاح');
            if (onSaved) {
              onSaved();
            } else {
              router.push(`/trips/${journeyId}`);
            }
          },
        },
      );
    } else {
      createTripPolicyMutation(payload, {
        onSuccess: () => {
          draft.clear();
          toast.success('تم إنشاء البوليصة بنجاح');
          if (onSaved) {
            onSaved();
          } else {
            router.push(`/trips/${journeyId}`);
          }
        },
      });
    }
  };

  /* ---------------------------- Loading Guard ----------------------------- */
  if (isEditMode && isGetPolicyPending) {
    return <div className="p-4">Loading policy data...</div>;
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" dir="rtl">
        <DraftBanner restoredAt={draft.restoredAt} onStartOver={draft.discard} />
        {/* Policy Number */}
        <FormField
          control={form.control}
          name="policyNo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>رقم البوليصة</FormLabel>
              <FormControl>
                <Input placeholder="POL-2025-009" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Policy Date */}
        <FormField
          control={form.control}
          name="policyDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>تاريخ البوليصة</FormLabel>
              <FormControl>
                <Input type="date" min={minPolicyDate} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="deliveryGovId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                محافظة التسليم <span className="text-destructive">*</span>
              </FormLabel>
              <Select
                value={field.value ?? ''}
                onValueChange={(value) => {
                  // Radix also fires this when a loaded policy sets the value; only a real change
                  // of governorate may clear the area, or editing a policy loses its saved area.
                  if (!value || value === field.value) {
                    return;
                  }
                  field.onChange(value);
                  form.setValue('deliveryAreaId', '');
                }}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="اختر المحافظة" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {governments?.map((gov) => (
                    <SelectItem key={gov.id} value={String(gov.id)}>
                      {gov.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="deliveryAreaId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                منطقة التسليم <span className="text-destructive">*</span>
              </FormLabel>
              <Select
                // Radix shows the saved area's name only if the options exist when it mounts,
                // and they load after the governorate, so remount once they arrive.
                key={`areas-${deliveryGovId}-${areas?.length ?? 0}`}
                value={field.value ?? ''}
                onValueChange={field.onChange}
                disabled={!deliveryGovId || !areas?.length}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="اختر المنطقة" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {areas?.map((area) => (
                    <SelectItem key={area.id} value={String(area.id)}>
                      {area.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
              {areaHasNoPrice && (
                <p role="alert" className="text-sm text-destructive">
                  {NO_AREA_PRICE_MESSAGE}
                </p>
              )}
            </FormItem>
          )}
        />

        {/* Loading Permit Number */}
        <FormField
          control={form.control}
          name="loadingPermitNo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>رقم اذن التحميل</FormLabel>
              <FormControl>
                <Input placeholder="LPM-0092" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Loading Date */}
        <FormField
          control={form.control}
          name="loadingDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>تاريخ التحميل</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Book Weight */}
        <FormField
          control={form.control}
          name="bookWeight"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                الوزن الدفتري <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Actual Weight */}
        <FormField
          control={form.control}
          name="actualWeight"
          render={({ field }) => (
            <FormItem>
              <FormLabel>الوزن الفعلي</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Delivery Weight */}
        <FormField
          control={form.control}
          name="deliveryWeight"
          render={({ field }) => (
            <FormItem>
              <FormLabel>وزن التسليم</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Shortage Quantity */}
        <FormField
          control={form.control}
          name="shortageQty"
          render={({ field }) => (
            <FormItem>
              <FormLabel>عجز الكمية</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Entry & Exit Times */}
        <FormField
          control={form.control}
          name="entryTimeFactory"
          render={({ field }) => (
            <FormItem>
              <FormLabel>وقت دخول المصنع</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="exitTimeFactory"
          render={({ field }) => (
            <FormItem>
              <FormLabel>وقت الخروج من المصنع</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Archive Number */}
        <FormField
          control={form.control}
          name="archiveNo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>رقم ارشيف المستندات</FormLabel>
              <FormControl>
                <Input type="text" placeholder="" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Trip Date */}
        <FormField
          control={form.control}
          name="tripDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>تاريخ الرحلة</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Trip Distance */}
        <FormField
          control={form.control}
          name="tripDistance"
          render={({ field }) => (
            <FormItem>
              <FormLabel>مسافة الرحلة</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="0"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {showExpenses && (
          <fieldset className="space-y-4 rounded-md border p-4">
            <legend className="px-1 text-sm font-semibold">مصروفات الرحلة</legend>
            <p className="text-muted-foreground text-xs">
              تُخصم من عهدة السائق عند الحفظ، ولا يمكن تعديل المصروف بعد ترحيله.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {POLICY_EXPENSE_FIELDS.map((expense) => {
                const locked = postedExpenses.has(expense.category);
                return (
                  <FormField
                    key={expense.name}
                    control={form.control}
                    name={expense.name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{expense.label}</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            placeholder="0"
                            disabled={locked}
                            value={field.value ?? ''}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === '' ? undefined : Number(e.target.value),
                              )
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                );
              })}
              <FormField
                control={form.control}
                name="fuelLiters"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>عدد لترات السولار</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        disabled={postedExpenses.has(TripTransactionCategory.DIESEL_FEES)}
                        value={field.value ?? ''}
                        onChange={(e) =>
                          field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="cardName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>اسم الكارته</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="اسم الكارته"
                        {...field}
                        value={field.value ?? ''}
                        disabled={postedExpenses.has(TripTransactionCategory.CARD_FEES)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </fieldset>
        )}

        {needsTransportSupplier && tripSupplier && (
          <div className="flex flex-col gap-2">
            <Label>مورد النقل</Label>
            <Input value={tripSupplier.name ?? ''} disabled readOnly />
          </div>
        )}

        {needsTransportSupplier && !tripSupplier && (
          <FormField
            control={form.control}
            name="transportSupplierId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>مورد النقل</FormLabel>
                <Select value={field.value ?? ''} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="اختر مورد النقل" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {suppliers.data
                      ?.filter((row) => row.type === 'TRANSPORTATION')
                      .map((row) => (
                        <SelectItem key={row.id} value={String(row.id)}>
                          {row.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {/* Submit Button */}
        <div className="flex justify-end gap-2 pt-4">
          <Button type="submit" loading={isSubmitting}>
            {isEditMode ? 'تحديث' : 'حفظ'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isSubmitting}
          >
            إلغاء
          </Button>
        </div>
      </form>
    </Form>
  );
};
