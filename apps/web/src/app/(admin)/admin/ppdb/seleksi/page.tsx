'use client';

import { PpdbAdminWorkspace } from '@/features/ppdb/admin/ppdb-workspace';
import { PermissionGate } from '@/components/shared/permission-gate';

export default function PpdbSelectionPage() {
  return (
    <PermissionGate permission={['ppdb.selection.run']}>
      <PpdbAdminWorkspace mode="selection" />
    </PermissionGate>
  );
}
