/**
 * Definisi Role resmi SISTLABUM
 */
export type RoleCode =
  | 'super_admin'
  | 'admin_tu'
  | 'principal'
  | 'vice_principal'
  | 'teacher'
  | 'tahfidz_teacher'
  | 'homeroom'
  | 'counselor'
  | 'facility_staff'
  | 'ppdb_committee'
  | 'librarian'
  | 'treasurer'
  | 'bendahara'
  | 'student_affairs'
  | 'public_relations'
  | 'operator_cms'
  | 'admin_kurikulum'
  | 'kurikulum'
  | 'kepegawaian'
  | 'absensi_staff'
  | 'uks_staff'
  | 'ekstrakurikuler_staff'
  | 'digital_learning_staff'
  | 'committee'
  | 'supervisor'
  | 'student'
  | 'guardian'
  | 'applicant'
  | 'guest';

export interface UserProfileSummary {
  name?: string;
  fullName?: string;
  nip?: string;
  nuptk?: string;
  nis?: string;
  nisn?: string;
  className?: string;
  position?: string | null;
  isTahfidzTeacher?: boolean;
  avatarUrl?: string;
  [key: string]: unknown;
}

export interface User {
  id: string;
  schoolId: string | null;
  username: string;
  email: string | null;
  phone: string | null;
  status: 'active' | 'inactive' | 'suspended' | string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  roles: RoleCode[] | string[];
  permissions: string[];
  profile: UserProfileSummary;
  full_name?: string;
  name?: string;
  nip?: string;
  avatar_url?: string | null;
}

export interface AuthTokens {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken?: string;
}

export interface LoginPayload {
  identifier?: string;
  password?: string;
  platform?: 'web' | 'android' | 'ios';
  fcm_token?: string;
  totp_code?: string;
  recovery_code?: string;
  mfa_token?: string;
  remember_device?: boolean;
  trusted_device_token?: string;
  isAdminLogin?: boolean;
}

export interface LoginResult {
  user: User | null;
  destination: PortalDestination | null;
  mfa_required?: boolean;
  mfa_token?: string;
  mfa_enrollment_required?: boolean;
  enrollment_token?: string;
}

export interface LoginResponseData {
  user: User;
  tokens: AuthTokens;
}

export type PortalDestination = 'admin' | 'siswa' | 'ortu' | 'guru' | 'staf' | 'kepsek' | 'ppdb' | 'portal';

export type AuthUser = User;
export type UserRole = RoleCode | string;
export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  success?: boolean;
  meta?: any;
}

