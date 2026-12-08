import { UserRound } from 'lucide-react';
import { listStaff } from '@desk/adapters';
import { Card, CardHeader, EmptyState } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireBusiness } from '@/lib/auth';
import { db } from '@/lib/db';
import { ProfileForm } from './profile-form';
import { NewStaffForm, StaffCard } from './staff-forms';

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { business } = await requireBusiness(slug);
  const staff = await listStaff(db(), business.id);
  return (
    <>
      <PageHeader title="Settings" description="Business details, staff and their working hours." />
      <Card className="grid gap-4" aria-labelledby="profile-title">
        <CardHeader
          id="profile-title"
          title="Business"
          description="When the agent cannot help, it asks the client to call the contact phone."
        />
        <ProfileForm
          slug={slug}
          name={business.name}
          timezone={business.timezone}
          contactPhone={business.contact_phone ?? ''}
          slotMinutes={business.slot_minutes}
        />
      </Card>
      <section aria-labelledby="staff-title" className="grid gap-4">
        <div className="grid gap-0.5">
          <h2 id="staff-title" className="text-h2">
            Staff
          </h2>
          <p className="text-small text-text-muted">
            Free slots come from these hours minus busy time in each person’s Google Calendar. Times
            are in <span className="font-mono">{business.timezone}</span>.
          </p>
        </div>
        {staff.length === 0 ? (
          <EmptyState icon={UserRound} title="No staff yet">
            Add the people clients can book with, then set their weekly hours.
          </EmptyState>
        ) : (
          staff.map((member) => <StaffCard key={member.id} slug={slug} member={member} />)
        )}
        <Card className="grid gap-4" aria-labelledby="new-staff-title">
          <CardHeader id="new-staff-title" title="Add staff member" />
          <NewStaffForm slug={slug} />
        </Card>
      </section>
    </>
  );
}
