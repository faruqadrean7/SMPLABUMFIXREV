<?php

use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    require __DIR__.'/api/auth.php';
    require __DIR__.'/api/portal.php';
    require __DIR__.'/api/master.php';
    require __DIR__.'/api/academic.php';
    require __DIR__.'/api/cbt.php';
    require __DIR__.'/api/student_affairs.php';
    require __DIR__.'/api/counseling.php';
    require __DIR__.'/api/facilities.php';
    require __DIR__.'/api/cms.php';
    // Legacy PPDB aliases remain available while SPMB is the canonical route.
    require __DIR__.'/api/ppdb.php';
    require __DIR__.'/api/spmb.php';
    require __DIR__.'/api/guest.php';
    require __DIR__.'/api/relations.php';
    require __DIR__.'/api/notifications.php';
    require __DIR__.'/api/reports.php';
    require __DIR__.'/api/finance.php';
    require __DIR__.'/api/tata_usaha.php';
    require __DIR__.'/api/document_templates.php';
    require __DIR__.'/api/helpdesk.php';
    require __DIR__.'/api/planning.php';
    require __DIR__.'/api/quality.php';
    require __DIR__.'/api/integrations.php';
    require __DIR__.'/api/webhooks.php';
    require __DIR__.'/api/hrm.php';
    require __DIR__.'/api/kesiswaan.php';
    require __DIR__.'/api/academic_curriculum.php';
    require __DIR__.'/api/keuangan_workspace.php';
    require __DIR__.'/api/absensi_workspace.php';
    require __DIR__.'/api/sarpras_workspace.php';
    require __DIR__.'/api/library_workspace.php';
    require __DIR__.'/api/bk_workspace.php';
    require __DIR__.'/api/humas_workspace.php';
    require __DIR__.'/api/uks_workspace.php';
    require __DIR__.'/api/ekskul_workspace.php';
    require __DIR__.'/api/digital_learning_workspace.php';
    require __DIR__.'/api/pelaporan_workspace.php';
});
