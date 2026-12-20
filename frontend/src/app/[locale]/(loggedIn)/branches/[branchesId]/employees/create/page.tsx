import { redirect } from 'next/navigation';

// People are created in HR → Users; the employee form now only edits existing employees.
export default async function CreateEmployeeRedirect({
  params,
}: {
  params: Promise<{ locale: string; branchesId: string }>;
}) {
  const { locale, branchesId } = await params;
  redirect(`/${locale}/hr/users?create=employee&branch=${encodeURIComponent(branchesId)}`);
}
