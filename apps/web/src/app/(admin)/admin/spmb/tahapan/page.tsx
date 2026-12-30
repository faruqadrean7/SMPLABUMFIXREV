'use client';

import { PermissionGate } from '@/components/shared/permission-gate';
import { PpdbAdminWorkspace } from '@/features/ppdb/admin/ppdb-workspace';

export default function AdminPpdbTahapanPage() {
  return (
    <PermissionGate permission={['ppdb.applicant.read', 'ppdb.applicant.verify', 'ppdb.selection.run', 'ppdb.wave.manage']}>
      <PpdbAdminWorkspace mode="wave_stages" />
    </PermissionGate>
  );
}
