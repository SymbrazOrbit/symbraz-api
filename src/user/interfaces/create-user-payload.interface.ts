export interface ICreateUserPayload {
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone: string;
  passwordHash: string;
  country?: string;
  state?: string;
  city?: string;
  timezone?: string;
  preferredLanguage?: string;
}
