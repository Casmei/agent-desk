const storageKey = 'agent-desk.admin-token';

export const adminToken = {
  read: (): string | null =>
    localStorage.getItem(storageKey) ?? sessionStorage.getItem(storageKey),

  save(token: string, { remember }: { remember: boolean }): void {
    adminToken.clear();
    (remember ? localStorage : sessionStorage).setItem(storageKey, token);
  },

  clear(): void {
    localStorage.removeItem(storageKey);
    sessionStorage.removeItem(storageKey);
  },
};
