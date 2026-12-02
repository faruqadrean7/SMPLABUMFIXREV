'use client';

import { PpdbAdminWorkspace } from '@/features/ppdb/admin/ppdb-workspace';
import { PermissionGate } from '@/components/shared/permission-gate';

export default function PpdbReRegistrationPage() {
  return (
    <PermissionGate permission={['ppdb.applicant.verify', 'ppdb.applicant.read']}>
      <PpdbAdminWorkspace mode="re_registration" />
    </PermissionGate>
  );
}
