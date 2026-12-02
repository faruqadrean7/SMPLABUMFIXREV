# BATCH 8A — ROLE & PERMISSION PROPOSAL (`wakasek` & `operator`)

**Status:** Proposal untuk persetujuan manusia (belum diimplementasikan ke seeder/database).

| Role Baru (Usulan) | Deskripsi | Scope | Usulan Permission Utama | Batasan Keamanan |
|---|---|---|---|---|
| `wakasek` | Wakil Kepala Sekolah | Terbatas `school_id` | `dashboard.executive`, `academic.schedule.manage`, `academic.journal.write`, `executive.approval.manage`, `reports.view` | Tidak memiliki `auth.role.manage`, `auth.user.write`, atau akses lintas sekolah (`super_admin`). |
| `operator` | Operator Sekolah / Dapodik | Terbatas `school_id` | `master.academic_year.manage`, `master.student.read`, `master.student.write`, `master.teacher.manage`, `master.class.manage`, `master.subject.manage` | Tidak memiliki `executive.approval.manage`, `counseling.case.read`, atau akses `super_admin`. |
