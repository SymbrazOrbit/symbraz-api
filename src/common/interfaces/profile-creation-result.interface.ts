export interface IProfileCreationResult<T> {
  profile: T;
  accessToken: string;
  refreshToken: string;
}