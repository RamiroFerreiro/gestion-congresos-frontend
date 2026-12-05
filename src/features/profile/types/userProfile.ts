export interface UserProfileResponse {
  userId: number;
  code: string;
  firstName: string;
  lastName: string;
  email: string;
  documentNumber: string | null;
  country: string;
  enabled: boolean;
}

export interface UpdateUserProfileRequest {
  firstName: string;
  lastName: string;
  documentNumber: string;
  country: string;
}
