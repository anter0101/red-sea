import { redirect } from 'next/navigation';

// People are created in HR → Users; the assistant wizard now only edits existing assistants.
export default async function CreateAssistantRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/hr/users?create=assistant`);
}
