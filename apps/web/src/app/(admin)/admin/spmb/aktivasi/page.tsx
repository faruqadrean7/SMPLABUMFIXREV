'use client';

import { PpdbAdminWorkspace } from '@/features/ppdb/admin/ppdb-workspace';
import { PermissionGate } from '@/components/shared/permission-gate';

export default function PpdbActivationPage() {
  return (
    <PermissionGate permission={['ppdb.applicant.verify', 'ppdb.applicant.read']}>
      <PpdbAdminWorkspace mode="activation" />
    </PermissionGate>
  );
}
