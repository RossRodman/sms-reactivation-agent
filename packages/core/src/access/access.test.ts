import { describe, expect, it } from 'vitest';
import { canAccessBusiness, canEditBusiness, canManageBusinesses } from './access';

describe('console access', () => {
  it('lets an owner change only their own business and an operator only read all', () => {
    const owner = {
      userId: 'owner',
      isOperator: false,
      memberships: [{ businessId: 1, role: 'owner' as const }],
    };
    const operator = { userId: 'operator', isOperator: true, memberships: [] };
    expect(canAccessBusiness(owner, 1)).toBe(true);
    expect(canEditBusiness(owner, 1)).toBe(true);
    expect(canAccessBusiness(owner, 2)).toBe(false);
    expect(canManageBusinesses(owner)).toBe(false);
    expect(canAccessBusiness(operator, 2)).toBe(true);
    expect(canEditBusiness(operator, 2)).toBe(false);
    expect(canManageBusinesses(operator)).toBe(true);
  });
});
