export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  /** With a null hash (unknown email), still spends the time of a check, so the answer time does not tell which emails exist. */
  abstract verify(hash: string | null, password: string): Promise<boolean>;
}
