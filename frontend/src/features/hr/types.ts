export interface HrUser {
  id: number;
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  roleId?: number | null;
  status?: string;
  activated?: boolean;
  createdAt?: string;
}

export interface HrUserForm {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  roleId?: number;
  status: 'AVAILABLE' | 'UNAVAILABLE';
}

export type HrUserPayload = Partial<Omit<HrUserForm, 'password'>> & {
  password?: string;
  username?: string;
  activated?: boolean;
};

export interface ExpiringDocument {
  userId: number;
  name: string;
  email?: string;
  role: string;
  /** PERSONALID, DRIVERLICENSE, INSURANCE, ... or DRIVER_LICENSE. */
  documentType: string;
  /** `YYYY-MM-DD`. */
  expiryDate: string;
  /** Negative when already expired. */
  daysLeft: number;
  state: 'EXPIRED' | 'SOON';
}

export interface ExpiringDocuments {
  items: ExpiringDocument[];
  expired: number;
  soon: number;
  windowDays: number;
}
