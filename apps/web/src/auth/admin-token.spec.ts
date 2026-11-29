import { expect, it } from 'vitest';
import { adminToken } from './admin-token';

it('keeps the token across browser restarts only when asked to remember it', () => {
  adminToken.save('remembered', { remember: true });
  expect(localStorage.length).toBe(1);

  adminToken.save('this-tab-only', { remember: false });
  expect(localStorage.length).toBe(0);
  expect(adminToken.read()).toBe('this-tab-only');

  adminToken.clear();
  expect(adminToken.read()).toBeNull();
});
