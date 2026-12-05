export interface FirstLoginRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  documentNumber: string;
  country: string;
}

export interface FirstLoginResponse {
  message: string;
}
