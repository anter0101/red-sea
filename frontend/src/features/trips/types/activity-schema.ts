import { z } from 'zod';

export const tripPolicySchema = z.object({
  journeyId: z.number().optional(), // رحلة الرحلة
  // Revenue = the client's price for the delivery area x the book weight, so these three are required.
  deliveryGovId: z.string({ error: 'محافظة التسليم مطلوبة' }).min(1, 'محافظة التسليم مطلوبة'),
  deliveryAreaId: z.string({ error: 'منطقة التسليم مطلوبة' }).min(1, 'منطقة التسليم مطلوبة'), // موقع التسليم
  employeeId: z.string().optional(), // مفوض الاستلام
  policyNo: z.string().optional(), // رقم البوليصة
  policyDate: z.string().optional(), // تاريخ البوليصة
  loadingPermitNo: z.string().optional(), // رقم اذن التحميل
  loadingDate: z.string().optional(), // تاريخ التحميل
  bookWeight: z.coerce
    .number({ error: 'الوزن الدفتري مطلوب' })
    .positive('الوزن الدفتري لازم يكون أكبر من صفر'), // الوزن الدفتري
  actualWeight: z.coerce.number().min(0).optional(), // الوزن الفعلي
  deliveryWeight: z.coerce.number().min(0).optional(), // وزن التسليم
  shortageQty: z.coerce.number().min(0).optional(), // عجز الكمية
  entryTimeFactory: z.string().optional(), // وقت دخول المصنع
  exitTimeFactory: z.string().optional(), // وقت الخروج من المصنع
  archiveNo: z.string().optional(), // رقم ارشيف المستندات
  tripDate: z.string().optional(), // تاريخ الرحلة
  tripDistance: z.coerce.number().min(0).optional(), // مسافة الرحلة
  policyFile: z.string().optional(), // ملف البوليصة
  transportSupplierId: z.string().optional(),
  dieselFees: z.coerce.number().min(0).optional(), // سولار
  fuelLiters: z.coerce.number().min(0).optional(), // عدد اللترات
  cardFees: z.coerce.number().min(0).optional(), // كارته
  cardName: z.string().optional(), // اسم الكارته
  scaleFees: z.coerce.number().min(0).optional(), // ميزان
  tipsFees: z.coerce.number().min(0).optional(), // اكراميات
});

/** While typing these are still empty; the schema requires them when the form is saved. */
export type TripPolicyFormValues = Omit<
  z.infer<typeof tripPolicySchema>,
  'deliveryGovId' | 'deliveryAreaId' | 'bookWeight'
> & {
  deliveryGovId?: string;
  deliveryAreaId?: string;
  bookWeight?: number;
};
