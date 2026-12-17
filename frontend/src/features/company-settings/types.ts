export interface CompanySettings {
  id: number;
  name: string;
  taxCard: string;
  commercialRegister: string;
  invoiceStartNumber: number | null;
  invoiceNextNumber: number | null;
  invoiceNumberLocked: boolean;
}

export interface CompanySettingsFormValues {
  name: string;
  taxCard: string;
  commercialRegister: string;
  /** Digits only. Empty means not set yet. */
  invoiceStartNumber: string;
}

export type CompanySettingsPayload = Omit<CompanySettingsFormValues, 'invoiceStartNumber'> & {
  invoiceStartNumber?: number;
};
