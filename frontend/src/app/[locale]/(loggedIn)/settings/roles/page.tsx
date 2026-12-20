import { redirect } from 'next/navigation';

// The roles screen now lives in the HR module.
export default async function OldRolesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/hr/roles`);
}
