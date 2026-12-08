export type Membership = { businessId: number; role: 'owner' };

export type Viewer = {
  userId: string;
  isOperator: boolean;
  memberships: readonly Membership[];
};

export function canManageBusinesses(viewer: Viewer): boolean {
  return viewer.isOperator;
}

export function canAccessBusiness(viewer: Viewer, businessId: number): boolean {
  return (
    viewer.isOperator ||
    viewer.memberships.some((membership) => membership.businessId === businessId)
  );
}

export function canEditBusiness(viewer: Viewer, businessId: number): boolean {
  return viewer.memberships.some((membership) => membership.businessId === businessId);
}

export function homeBusinessId(viewer: Viewer): number | null {
  return viewer.memberships[0]?.businessId ?? null;
}
