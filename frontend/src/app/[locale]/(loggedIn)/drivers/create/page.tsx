import { redirect } from 'next/navigation';

// People are created in HR → Users; the driver wizard now only edits existing drivers.
export default async function CreateDriverRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/hr/users?create=driver`);
}
