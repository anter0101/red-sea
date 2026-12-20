import { redirect } from 'next/navigation';

export default async function HrIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/hr/users`);
}
