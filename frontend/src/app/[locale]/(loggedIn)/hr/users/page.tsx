import { Suspense } from 'react';

import { UsersPageClient } from '@/features/hr/components/users-page-client';

export default function HrUsersPage() {
  // The client page reads ?create= from the URL, which needs a Suspense boundary.
  return (
    <Suspense>
      <UsersPageClient />
    </Suspense>
  );
}
