import { PersonProfileClient } from '@/features/hr/components/person-profile-client';

export default async function HrPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PersonProfileClient userId={Number(id)} />;
}
