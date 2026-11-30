export abstract class AccessTokenIssuer {
  abstract issue(subject: {
    userId: string;
    businessId: string;
  }): Promise<string>;
}
