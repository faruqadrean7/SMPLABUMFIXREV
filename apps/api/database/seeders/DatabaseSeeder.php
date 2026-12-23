<?php

namespace Database\Seeders;

use App\Models\GradeLevel;
use App\Models\PaymentProviderSetting;
use App\Models\Permission;
use App\Models\PPDBRequirement;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 0. Default Canonical School (Tenant)
        $school = School::firstOrCreate(
            ['id' => '00000000-0000-0000-0000-000000000001'],
            [
                'name' => 'SMP Laboratorium Universitas Negeri Malang',
                'npsn' => '20533807',
                'address' => 'Jl. Simpang Bogor No. T-7, Sumbersari, Kec. Lowokwaru, Kota Malang, Jawa Timur 65145',
                'phone' => '(0341) 551312',
                'email' => 'smplabum@gmail.com',
                'timezone' => 'Asia/Jakarta',
                'is_active' => true,
            ]
        );

        // 0.1 Canonical Grade Levels (SMP: VII, VIII, IX)
        GradeLevel::firstOrCreate(['school_id' => $school->id, 'sort_order' => 7], ['name' => 'Kelas VII']);
        GradeLevel::firstOrCreate(['school_id' => $school->id, 'sort_order' => 8], ['name' => 'Kelas VIII']);
        GradeLevel::firstOrCreate(['school_id' => $school->id, 'sort_order' => 9], ['name' => 'Kelas IX']);

        // 1. Roles
        $rolesData = [
            ['code' => 'super_admin', 'name' => 'Super Administrator'],
            ['code' => 'admin_tu', 'name' => 'Admin Tata Usaha'],
            ['code' => 'admin_kurikulum', 'name' => 'Admin Akademik & Kurikulum'],
            ['code' => 'principal', 'name' => 'Kepala Sekolah'],
            ['code' => 'teacher', 'name' => 'Guru Mata Pelajaran'],
            ['code' => 'tahfidz_teacher', 'name' => 'Guru Khusus Tahfidz Al-Qur\'an'],
            ['code' => 'homeroom', 'name' => 'Wali Kelas'],
            ['code' => 'counselor', 'name' => 'Guru BK (Bimbingan Konseling)'],
            ['code' => 'facility_staff', 'name' => 'Staf Sarana & Prasarana'],
            ['code' => 'ppdb_committee', 'name' => 'Panitia SPMB'],
            ['code' => 'librarian', 'name' => 'Pustakawan'],
            ['code' => 'student_affairs', 'name' => 'Staf Kesiswaan'],
            ['code' => 'public_relations', 'name' => 'Staf Humas'],
            ['code' => 'bendahara', 'name' => 'Bendahara / Keuangan'],
            ['code' => 'kepegawaian', 'name' => 'Staf Kepegawaian (HRM)'],
            ['code' => 'uks_staff', 'name' => 'Admin UKS'],
            ['code' => 'ekstrakurikuler_staff', 'name' => 'Admin Ekstrakurikuler'],
            ['code' => 'student', 'name' => 'Siswa'],
            ['code' => 'guardian', 'name' => 'Orang Tua / Wali Murid'],
            ['code' => 'staff', 'name' => 'Staf / Tenaga Kependidikan'],
            ['code' => 'guest', 'name' => 'Tamu / Calon Siswa'],
        ];

        $roleModels = [];
        foreach ($rolesData as $roleInfo) {
            $roleModels[$roleInfo['code']] = Role::firstOrCreate(
                ['code' => $roleInfo['code']],
                [
                    'name' => $roleInfo['name'],
                    'is_system' => true,
                ]
            );
        }

        // 2. Core Permissions
        $permissionsData = [
            // Auth & Users
            ['code' => 'auth.user.read', 'description' => 'Melihat daftar pengguna'],
            ['code' => 'auth.user.write', 'description' => 'Mengelola akun pengguna'],
            ['code' => 'auth.role.manage', 'description' => 'Mengelola role dan permission'],
            ['code' => 'audit.read', 'description' => 'Melihat catatan log audit keamanan'],

            // Master Data
            ['code' => 'master.academic_year.manage', 'description' => 'Mengelola tahun ajaran dan semester'],
            ['code' => 'master.student.read', 'description' => 'Melihat data siswa'],
            ['code' => 'master.student.write', 'description' => 'Mengubah data siswa'],
            ['code' => 'master.teacher.manage', 'description' => 'Mengelola data guru'],
            ['code' => 'master.class.manage', 'description' => 'Mengelola kelas dan rombel'],
            ['code' => 'master.subject.manage', 'description' => 'Mengelola mata pelajaran'],
            ['code' => 'master.room.manage', 'description' => 'Mengelola ruangan dan fasilitas dasar'],
            ['code' => 'master.promotion.manage', 'description' => 'Mengelola kenaikan kelas dan kelulusan siswa'],

            // SPMB
            ['code' => 'ppdb.wave.manage', 'description' => 'Mengelola gelombang dan jalur SPMB'],
            ['code' => 'ppdb.applicant.read', 'description' => 'Melihat pendaftar SPMB'],
            ['code' => 'ppdb.applicant.verify', 'description' => 'Verifikasi berkas pendaftar SPMB'],
            ['code' => 'ppdb.selection.run', 'description' => 'Menjalankan proses seleksi SPMB'],

            // Akademik & LMS
            ['code' => 'academic.schedule.read', 'description' => 'Melihat jadwal pelajaran'],
            ['code' => 'academic.schedule.manage', 'description' => 'Mengelola jadwal pelajaran'],
            ['code' => 'academic.journal.read', 'description' => 'Melihat jurnal mengajar'],
            ['code' => 'academic.journal.write', 'description' => 'Mengisi jurnal mengajar'],
            ['code' => 'academic.attendance.read', 'description' => 'Melihat presensi siswa'],
            ['code' => 'academic.attendance.write', 'description' => 'Mencatat presensi siswa'],
            ['code' => 'academic.leave.read', 'description' => 'Melihat permohonan izin siswa dalam cakupan yang diizinkan'],
            ['code' => 'academic.leave.create', 'description' => 'Mengajukan permohonan izin siswa sendiri'],
            ['code' => 'academic.leave.decide', 'description' => 'Memutuskan permohonan izin siswa dalam cakupan kelas'],
            ['code' => 'academic.grade.read', 'description' => 'Melihat nilai'],
            ['code' => 'academic.grade.write', 'description' => 'Menginput nilai'],
            ['code' => 'academic.report.generate', 'description' => 'Mencetak rapor'],
            ['code' => 'program.manage', 'description' => 'Mengelola materi, tugas, dan target program khusus'],
            ['code' => 'tahfidz.manage', 'description' => 'Mengelola penilaian hafalan per surah dan progres Tahfidz'],

            // CBT
            ['code' => 'cbt.bank.write', 'description' => 'Mengelola bank soal'],
            ['code' => 'cbt.exam.manage', 'description' => 'Mengelola jadwal dan sesi ujian CBT'],
            ['code' => 'cbt.proctor.action', 'description' => 'Aksi pengawas ujian CBT'],
            ['code' => 'cbt.exam.take', 'description' => 'Mengerjakan ujian CBT'],
            ['code' => 'cbt.exam.review', 'description' => 'Melihat review dan pembahasan ujian CBT'],

            // Kesiswaan & BK
            ['code' => 'student.point.read', 'description' => 'Melihat poin pelanggaran/prestasi'],
            ['code' => 'student.point.write', 'description' => 'Mencatat poin pelanggaran/prestasi'],
            ['code' => 'counseling.case.read', 'description' => 'Melihat kasus konseling BK'],
            ['code' => 'counseling.case.write', 'description' => 'Mencatat sesi dan kasus konseling BK'],
            ['code' => 'bk.counseling.manage', 'description' => 'Mengelola catatan dan sesi konseling BK'],

            // Sarpras & Pustaka
            ['code' => 'facility.booking.manage', 'description' => 'Menyetujui/menolak booking fasilitas'],
            ['code' => 'facility.asset.manage', 'description' => 'Mengelola inventaris aset'],
            ['code' => 'library.book.manage', 'description' => 'Mengelola buku dan peminjaman pustaka'],

            // CMS & Notifikasi
            ['code' => 'cms.site.manage', 'description' => 'Mengelola pengaturan situs dan profil sekolah'],
            ['code' => 'cms.post.manage', 'description' => 'Mengelola artikel dan berita CMS'],
            ['code' => 'cms.gallery.manage', 'description' => 'Mengelola galeri foto, video, dan buletin digital CMS'],
            ['code' => 'cms.event.manage', 'description' => 'Mengelola agenda dan kalender kegiatan CMS'],
            ['code' => 'cms.download.manage', 'description' => 'Mengelola berkas dan dokumen pusat unduhan CMS'],
            ['code' => 'cms.page.manage', 'description' => 'Mengelola halaman statis dan menu navigasi CMS'],
            ['code' => 'notification.broadcast', 'description' => 'Kirim broadcast pengumuman'],

            // Buku Tamu & Humas
            ['code' => 'guest.book.read', 'description' => 'Melihat daftar dan detail buku tamu'],
            ['code' => 'guest.book.manage', 'description' => 'Mengelola buku tamu (checkout tamu)'],

            // Pengaduan & Aspirasi (Whistleblowing)
            ['code' => 'complaint.read', 'description' => 'Melihat daftar dan detail aduan/aspirasi'],
            ['code' => 'complaint.manage', 'description' => 'Menindaklanjuti dan mengubah status aduan/aspirasi'],
            ['code' => 'complaint.view_reporter', 'description' => 'Melihat identitas pelapor non-anonim aduan/aspirasi'],

            // Eksekutif & Persetujuan (SEC-APPR-09)
            ['code' => 'executive.approval.manage', 'description' => 'Mengelola antrean dan putusan persetujuan eksekutif'],
            ['code' => 'dashboard.executive', 'description' => 'Melihat dashboard dan ringkasan eksekutif'],
            ['code' => 'executive.dashboard.view', 'description' => 'Melihat ringkasan eksekutif dan analitik pimpinan'],
            ['code' => 'reports.view', 'description' => 'Melihat laporan dan rekapitulasi data sekolah'],

            // Keuangan (GAP-FIN-01)
            ['code' => 'finance.fee.manage', 'description' => 'Mengelola master jenis biaya sekolah'],
            ['code' => 'finance.invoice.manage', 'description' => 'Mengelola dan menerbitkan tagihan siswa'],
            ['code' => 'finance.payment.verify', 'description' => 'Memverifikasi, menolak, atau membatalkan pembayaran tagihan'],
            ['code' => 'finance.report.view', 'description' => 'Melihat rekap dan laporan keuangan'],

            // Tata Usaha (MODUL 01)
            ['code' => 'tata_usaha.manage', 'description' => 'Mengelola Tata Usaha, persuratan, disposisi, arsip, layanan surat, dan agenda'],

            // Kepegawaian / HRM (MODUL 02)
            ['code' => 'kepegawaian.manage', 'description' => 'Mengelola data kepegawaian, jabatan, SK, beban kerja, kinerja, penggajian, sertifikasi, dan pemberhentian'],

            // UKS & Kesehatan (MODUL 12)
            ['code' => 'uks.manage', 'description' => 'Mengelola data kesehatan siswa, kunjungan UKS, obat, dan rujukan'],

            // Ekstrakurikuler (MODUL 13)
            ['code' => 'ekstrakurikuler.manage', 'description' => 'Mengelola ekstrakurikuler, pembina, anggota, presensi latihan, prestasi, dan sertifikat'],
        ];

        $allPermissionIds = [];
        $permissionModelMap = [];
        foreach ($permissionsData as $perm) {
            $p = Permission::firstOrCreate(
                ['code' => $perm['code']],
                [
                    'description' => $perm['description'],
                ]
            );
            $allPermissionIds[] = $p->id;
            $permissionModelMap[$perm['code']] = $p->id;
        }

        // Hubungkan super_admin dengan semua permission
        $roleModels['super_admin']->permissions()->sync($allPermissionIds);

        // GAP-F: Pemetaan default permissions resmi berbasis Matriks Hak Akses SISTLABUM (Idempoten via syncWithoutDetaching)
        $assignRolePermissions = function (string $roleCode, array $permCodes) use ($roleModels, $permissionModelMap) {
            if (! isset($roleModels[$roleCode])) {
                return;
            }
            $ids = [];
            foreach ($permCodes as $code) {
                if (isset($permissionModelMap[$code])) {
                    $ids[] = $permissionModelMap[$code];
                }
            }
            if (! empty($ids)) {
                $roleModels[$roleCode]->permissions()->syncWithoutDetaching($ids);
            }
        };

        // 1. Kepala Sekolah (principal)
        $assignRolePermissions('principal', [
            'executive.approval.manage',
            'dashboard.executive',
            'executive.dashboard.view',
            'reports.view',
            'finance.report.view',
            'academic.grade.read',
            'academic.report.generate',
            'academic.attendance.read',
            'academic.leave.read',
            'academic.leave.decide',
            'academic.schedule.read',
            'academic.journal.read',
            'cbt.exam.manage',
            'student.point.read',
            'counseling.case.read',
            'facility.booking.manage',
            'facility.asset.manage',
            'guest.book.read',
            'complaint.read',
            'complaint.manage',
            'complaint.view_reporter',
            'audit.read',
            'master.student.read',
            'master.teacher.manage',
            'ppdb.applicant.read',
        ]);

        // 2. Admin Tata Usaha (admin_tu)
        $assignRolePermissions('admin_tu', [
            'tata_usaha.manage',
            'master.academic_year.manage',
            'master.student.read',
            'master.student.write',
            'master.teacher.manage',
            'master.class.manage',
            'master.subject.manage',
            'master.room.manage',
            'master.promotion.manage',
            'academic.schedule.read',
            'academic.schedule.manage',
            'academic.attendance.read',
            'academic.attendance.write',
            'academic.leave.read',
            'academic.leave.decide',
            'academic.report.generate',
            'guest.book.read',
            'guest.book.manage',
            'student.point.read',
            'facility.booking.manage',
            'facility.asset.manage',
            'audit.read',
        ]);

        // 2b. Staf Kepegawaian (kepegawaian)
        $assignRolePermissions('kepegawaian', [
            'kepegawaian.manage',
            'master.teacher.manage',
            'academic.schedule.read',
            'academic.leave.read',
            'academic.leave.decide',
        ]);

        // 2c. Admin Akademik & Kurikulum (admin_kurikulum)
        $assignRolePermissions('admin_kurikulum', [
            'master.academic_year.manage',
            'master.class.manage',
            'master.subject.manage',
            'master.promotion.manage',
            'academic.schedule.manage',
            'academic.schedule.read',
            'academic.journal.read',
            'academic.journal.write',
            'academic.leave.read',
            'academic.leave.decide',
            'academic.grade.read',
            'academic.grade.write',
            'academic.report.generate',
        ]);

        // 3. Guru Mata Pelajaran (teacher)
        $assignRolePermissions('teacher', [
            'academic.schedule.read',
            'academic.journal.read',
            'academic.journal.write',
            'academic.attendance.read',
            'academic.attendance.write',
            'academic.leave.read',
            'academic.leave.decide',
            'academic.grade.read',
            'academic.grade.write',
            'cbt.bank.write',
            'cbt.exam.manage',
            'cbt.proctor.action',
            'student.point.read',
            'student.point.write',
            'program.manage',
        ]);

        // 3b. Guru Khusus Tahfidz Al-Qur'an (tahfidz_teacher)
        $assignRolePermissions('tahfidz_teacher', [
            'academic.schedule.read',
            'academic.journal.read',
            'academic.journal.write',
            'academic.attendance.read',
            'academic.leave.read',
            'academic.leave.decide',
            'academic.attendance.write',
            'academic.grade.read',
            'academic.grade.write',
            'student.point.read',
            'program.manage',
            'tahfidz.manage',
        ]);

        // 4. Wali Kelas (homeroom)
        $assignRolePermissions('homeroom', [
            'academic.schedule.read',
            'academic.journal.read',
            'academic.journal.write',
            'academic.attendance.read',
            'academic.leave.read',
            'academic.leave.decide',
            'academic.attendance.write',
            'academic.grade.read',
            'academic.grade.write',
            'academic.report.generate',
            'cbt.bank.write',
            'cbt.exam.manage',
            'cbt.proctor.action',
            'student.point.read',
            'student.point.write',
            'program.manage',
        ]);

        // 5. Guru BK (counselor)
        $assignRolePermissions('counselor', [
            'counseling.case.read',
            'counseling.case.write',
            'bk.counseling.manage',
            'complaint.read',
            'complaint.manage',
            'student.point.read',
            'student.point.write',
            'academic.attendance.read',
            'academic.grade.read',
        ]);

        // 6. Staf Sarana & Prasarana (facility_staff)
        $assignRolePermissions('facility_staff', [
            'facility.booking.manage',
            'facility.asset.manage',
        ]);

        // 7. Pustakawan (librarian)
        $assignRolePermissions('librarian', [
            'library.book.manage',
            'facility.asset.manage',
        ]);

        // 8. Panitia PPDB (ppdb_committee)
        $assignRolePermissions('ppdb_committee', [
            'ppdb.wave.manage',
            'ppdb.applicant.read',
            'ppdb.applicant.verify',
            'ppdb.selection.run',
        ]);

        // 9. Staf Kesiswaan (student_affairs)
        $assignRolePermissions('student_affairs', [
            'student.point.read',
            'student.point.write',
            'ekstrakurikuler.manage',
            'master.student.read',
            'master.student.write',
            'master.promotion.manage',
            'reports.view',
        ]);

        // 10. Staf Humas (public_relations)
        $assignRolePermissions('public_relations', [
            'guest.book.read',
            'guest.book.manage',
            'complaint.read',
            'complaint.manage',
            'cms.site.manage',
            'cms.post.manage',
            'cms.gallery.manage',
            'cms.event.manage',
            'cms.download.manage',
            'cms.page.manage',
        ]);

        // 11. Bendahara / Keuangan (bendahara)
        $assignRolePermissions('bendahara', [
            'finance.fee.manage',
            'finance.invoice.manage',
            'finance.payment.verify',
            'finance.report.view',
            'audit.read',
            'master.student.read',
            'reports.view',
        ]);

        // 12. Admin Absensi (absensi_staff)
        $assignRolePermissions('absensi_staff', [
            'academic.attendance.read',
            'academic.attendance.write',
            'master.student.read',
            'reports.view',
        ]);

        // 13. Petugas / Admin UKS (uks_staff)
        $assignRolePermissions('uks_staff', [
            'uks.manage',
            'master.student.read',
        ]);

        // 14. Admin Ekstrakurikuler (ekstrakurikuler_staff)
        $assignRolePermissions('ekstrakurikuler_staff', [
            'ekstrakurikuler.manage',
            'student.point.write',
            'master.student.read',
        ]);

        // 12. Siswa (student)
        $assignRolePermissions('student', [
            'cbt.exam.take',
            'cbt.exam.review',
            'academic.schedule.read',
            'academic.attendance.read',
            'academic.leave.read',
            'academic.leave.create',
            'student.point.read',
            'academic.grade.read',
        ]);

        // 12. Orang Tua / Wali Murid (guardian)
        $assignRolePermissions('guardian', [
            'academic.attendance.read',
            'academic.leave.read',
            'academic.leave.create',
            'academic.grade.read',
            'student.point.read',
        ]);

        // Enforce Least Privilege: pastikan peran siswa & wali murid tidak memiliki izin administratif
        $prohibitedStudentPerms = [
            'cbt.bank.write',
            'cbt.exam.manage',
            'cbt.proctor.action',
            'academic.grade.write',
            'academic.attendance.write',
            'academic.journal.write',
            'academic.report.generate',
            'facility.booking.manage',
            'facility.asset.manage',
            'complaint.manage',
            'counseling.case.write',
        ];
        $prohibitedStudentIds = array_filter(array_map(fn ($c) => $permissionModelMap[$c] ?? null, $prohibitedStudentPerms));
        if (! empty($prohibitedStudentIds) && isset($roleModels['student'])) {
            $roleModels['student']->permissions()->detach($prohibitedStudentIds);
        }

        $prohibitedGuardianPerms = [
            'cbt.exam.take',
            'cbt.exam.review',
            'cbt.bank.write',
            'cbt.exam.manage',
            'cbt.proctor.action',
            'academic.grade.write',
            'academic.attendance.write',
            'academic.journal.write',
            'academic.report.generate',
            'facility.booking.manage',
            'facility.asset.manage',
            'complaint.manage',
            'counseling.case.write',
        ];
        $prohibitedGuardianIds = array_filter(array_map(fn ($c) => $permissionModelMap[$c] ?? null, $prohibitedGuardianPerms));
        if (! empty($prohibitedGuardianIds) && isset($roleModels['guardian'])) {
            $roleModels['guardian']->permissions()->detach($prohibitedGuardianIds);
        }

        // 3. Initial Super Admin User
        $superAdmin = User::where('username', 'superadmin')->first();
        if (! $superAdmin) {
            $password = app()->runningUnitTests() ? bin2hex(random_bytes(24)) : getenv('INITIAL_ADMIN_PASSWORD');
            if (! $password && $this->command && defined('STDIN') && stream_isatty(STDIN)) {
                $password = $this->command->secret('Kata sandi awal superadmin');
            }
            if (! is_string($password) || strlen(trim($password)) < 8) {
                throw new \RuntimeException('Tentukan INITIAL_ADMIN_PASSWORD minimal 8 karakter untuk instalasi awal.');
            }
            $superAdmin = User::create([
                'school_id' => $school->id,
                'username' => 'superadmin',
                'email' => 'admin@labschool.sch.id',
                'password_hash' => Hash::make($password),
                'status' => 'active',
                'must_change_password' => true,
            ]);
        }

        if (! $superAdmin->roles()->where('role_id', $roleModels['super_admin']->id)->exists()) {
            $superAdmin->roles()->attach($roleModels['super_admin']->id);
        }

        // 4. Default Payment Provider Setting
        PaymentProviderSetting::firstOrCreate(
            ['name' => 'Bank Jatim Virtual Account'],
            [
                'instructions' => "1. Buka aplikasi m-Banking Bank Jatim atau ATM terdekat.\n2. Pilih menu Transfer / Pembayaran > Virtual Account.\n3. Masukkan nomor Virtual Account (VA) yang tertera pada faktur tagihan ananda.\n4. Periksa kecocokan nama siswa dan nominal tagihan.\n5. Selesaikan transaksi dan simpan struk / bukti transfer.\n6. Unggah foto slip pembayaran dan masukkan nomor referensi transaksi.",
                'info_url' => 'https://bankjatim.co.id/panduan-va',
                'is_active' => true,
            ]
        );

        // 5. Default Active PPDB Wave & SMP Tracks
        $existingActiveWave = PPDBWave::where('school_id', $school->id)
            ->where('status', 'aktif')
            ->first();

        $ppdbWave = $existingActiveWave ?? PPDBWave::firstOrCreate(
            ['name' => 'Gelombang 1 Reguler & Prestasi 2026/2027'],
            [
                'school_id' => $school->id,
                'open_at' => Carbon::now()->subDays(5),
                'close_at' => Carbon::now()->addDays(60),
                'result_publish_at' => Carbon::now()->addDays(65),
                'status' => 'aktif',
            ]
        );

        $defaultTracks = [
            [
                'code' => 'REGULER',
                'name' => 'Jalur Reguler',
                'quota' => 120,
                'formula' => ['rapor_weight' => 60, 'test_weight' => 40],
            ],
            [
                'code' => 'PRESTASI',
                'name' => 'Jalur Prestasi (Akademik & Non-Akademik)',
                'quota' => 40,
                'formula' => ['rapor_weight' => 40, 'achievement_weight' => 60],
            ],
            [
                'code' => 'AFIRMASI',
                'name' => 'Jalur Afirmasi / KIP',
                'quota' => 30,
                'formula' => ['rapor_weight' => 100],
            ],
            [
                'code' => 'ZONASI',
                'name' => 'Jalur Zonasi & Domisili',
                'quota' => 50,
                'formula' => ['distance_weight' => 70, 'rapor_weight' => 30],
            ],
        ];

        foreach ($defaultTracks as $t) {
            $track = PPDBTrack::firstOrCreate(
                ['wave_id' => $ppdbWave->id, 'code' => $t['code']],
                [
                    'name' => $t['name'],
                    'quota' => $t['quota'],
                    'score_formula' => $t['formula'],
                ]
            );

            $requirements = [
                ['document_type' => 'KK', 'is_required' => true, 'description' => 'Kartu Keluarga asli / fotokopi legalisir'],
                ['document_type' => 'AKTA', 'is_required' => true, 'description' => 'Akta Kelahiran calon siswa'],
                ['document_type' => 'FOTO', 'is_required' => true, 'description' => 'Pas foto berseragam / rapi 3x4 latar belakang merah/biru'],
                ['document_type' => 'RAPOR', 'is_required' => true, 'description' => 'Scan nilai rapor 5 semester terakhir atau SKL'],
                ['document_type' => 'PRESTASI', 'is_required' => ($t['code'] === 'PRESTASI'), 'description' => 'Piagam / sertifikat kejuaraan minimal tingkat kota/kabupaten'],
            ];

            foreach ($requirements as $r) {
                PPDBRequirement::firstOrCreate(
                    ['track_id' => $track->id, 'document_type' => $r['document_type']],
                    [
                        'is_required' => $r['is_required'],
                        'description' => $r['description'],
                    ]
                );
            }
        }

        // WEB-CMS-REAL-01: seeded public content from the official school website.
        $this->call(SmpPublicContentSeeder::class);
    }
}
