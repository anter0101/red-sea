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
