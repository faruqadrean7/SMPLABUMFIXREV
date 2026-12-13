<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Seeder 15 akun admin modul untuk sidebar Admin SMP LAB Malang.
 *
 * Idempoten: aman dijalankan berulang kali.
 *
 *   php artisan db:seed --class=SmpModuleAdminSeeder
 */
class SmpModuleAdminSeeder extends Seeder
{
    public function run(): void
    {
        $school = School::first() ?? School::create([
            'id' => '00000000-0000-0000-0000-000000000001',
            'name' => 'SMP Laboratorium UM Malang',
            'npsn' => '20533001',
            'address' => 'Jl. Semarang No. 5, Malang',
        ]);

        $modules = [
            [
                'username' => 'tatausahasmplab',
                'email' => 'tatausahasmplab@labschool.sch.id',
                'password' => 'tatausaha123',
                'role_code' => 'admin_tu',
                'role_name' => 'Admin Tata Usaha',
                'permissions' => [
                    'tata_usaha.manage',
                    'master.student.read',
                    'master.student.write',
                    'master.teacher.manage',
                    'guest.book.read',
                    'guest.book.manage',
                ],
            ],
            [
                'username' => 'kepegawaiansmplab',
                'email' => 'kepegawaiansmplab@labschool.sch.id',
                'password' => 'kepegawaian123',
                'role_code' => 'kepegawaian',
                'role_name' => 'Staf Kepegawaian',
                'permissions' => [
                    'kepegawaian.manage',
                    'master.teacher.manage',
                    'academic.schedule.read',
                ],
            ],
            [
                'username' => 'kesiswaansmplab',
                'email' => 'kesiswaansmplab@labschool.sch.id',
                'password' => 'kesiswaan123',
                'role_code' => 'student_affairs',
                'role_name' => 'Admin Kesiswaan',
                'permissions' => [
                    'master.student.read',
                    'master.student.write',
                    'master.promotion.manage',
                    'student.point.read',
                    'student.point.write',
                ],
            ],
            [
                'username' => 'akademiksmplab',
                'email' => 'akademiksmplab@labschool.sch.id',
                'password' => 'akademik123',
                'role_code' => 'admin_kurikulum',
                'role_name' => 'Admin Akademik & Kurikulum',
                'permissions' => [
                    'master.academic_year.manage',
                    'master.class.manage',
                    'master.subject.manage',
                    'master.promotion.manage',
                    'academic.schedule.manage',
                    'academic.schedule.read',
                    'academic.journal.write',
                    'academic.journal.read',
                    'academic.grade.read',
                    'academic.grade.write',
                    'academic.report.generate',
                    'student.point.write',
                ],
            ],
            [
                'username' => 'keuangansmplab',
                'email' => 'keuangansmplab@labschool.sch.id',
                'password' => 'keuangan123',
                'role_code' => 'bendahara',
                'role_name' => 'Admin Keuangan / Bendahara',
                'permissions' => [
                    'finance.fee.manage',
                    'finance.invoice.manage',
                    'finance.payment.verify',
                    'finance.report.view',
                ],
            ],
            [
                'username' => 'absensismplab',
                'email' => 'absensismplab@labschool.sch.id',
                'password' => 'absensi123',
                'role_code' => 'absensi_staff',
                'role_name' => 'Admin Absensi',
                'permissions' => [
                    'academic.attendance.read',
                    'academic.attendance.write',
                ],
            ],
            [
                'username' => 'sarprassmplab',
                'email' => 'sarprassmplab@labschool.sch.id',
                'password' => 'sarpras123',
                'role_code' => 'facility_staff',
                'role_name' => 'Admin Sarpras',
                'permissions' => [
                    'facility.booking.manage',
                    'facility.asset.manage',
                ],
            ],
            [
                'username' => 'perpustakaansmplab',
                'email' => 'perpustakaansmplab@labschool.sch.id',
                'password' => 'perpustakaan123',
                'role_code' => 'librarian',
                'role_name' => 'Admin Perpustakaan',
                'permissions' => [
                    'library.book.manage',
                ],
            ],
            [
                'username' => 'bksmplab',
                'email' => 'bksmplab@labschool.sch.id',
                'password' => 'bk123',
                'role_code' => 'counselor',
                'role_name' => 'Admin Bimbingan Konseling',
                'permissions' => [
                    'counseling.case.read',
                    'counseling.case.write',
                ],
            ],
            [
                'username' => 'ppdbsmplab',
                'email' => 'ppdbsmplab@labschool.sch.id',
                'password' => 'ppdb123',
                'role_code' => 'ppdb_committee',
                'role_name' => 'Admin PPDB / SPMB',
                'permissions' => [
                    'ppdb.wave.manage',
                    'ppdb.applicant.read',
                    'ppdb.applicant.verify',
                    'ppdb.selection.run',
                ],
            ],
            [
                'username' => 'humassmplab',
                'email' => 'humassmplab@labschool.sch.id',
                'password' => 'humas123',
                'role_code' => 'public_relations',
                'role_name' => 'Admin Humas & CMS',
                'permissions' => [
                    'guest.book.read',
                    'guest.book.manage',
                    'complaint.read',
                    'complaint.manage',
                    'cms.site.manage',
                    'cms.post.manage',
                ],
            ],
            [
                'username' => 'ukssmplab',
                'email' => 'ukssmplab@labschool.sch.id',
                'password' => 'uks123',
                'role_code' => 'uks_staff',
                'role_name' => 'Admin UKS',
                'permissions' => [
                    'uks.manage',
                ],
            ],
            [
                'username' => 'ekskulsmplab',
                'email' => 'ekskulsmplab@labschool.sch.id',
                'password' => 'ekskul123',
                'role_code' => 'ekstrakurikuler_staff',
                'role_name' => 'Admin Ekstrakurikuler',
                'permissions' => [
                    'ekstrakurikuler.manage',
                    'student.point.write',
                ],
            ],
            [
                'username' => 'digilearningsmplab',
                'email' => 'digilearningsmplab@labschool.sch.id',
                'password' => 'digilearning123',
                'role_code' => 'digital_learning_staff',
                'role_name' => 'Admin Digital Learning',
                'permissions' => [
                    'cbt.bank.write',
                    'cbt.exam.manage',
                    'cbt.proctor.action',
                    'academic.schedule.read',
                    'academic.journal.read',
                ],
            ],
            [
                'username' => 'pelaporansmplab',
                'email' => 'pelaporansmplab@labschool.sch.id',
                'password' => 'pelaporan123',
                'role_code' => 'principal',
                'role_name' => 'Admin Pelaporan & Manajemen',
                'permissions' => [
                    'reports.view',
                    'executive.dashboard.view',
                    'dashboard.executive',
                    'executive.approval.manage',
                ],
            ],
        ];

        $superAdminRole = Role::where('code', 'super_admin')->first();

        foreach ($modules as $mod) {
            $role = Role::firstOrCreate(
                ['code' => $mod['role_code']],
                ['name' => $mod['role_name'], 'is_system' => true]
            );

            $permIds = [];
            foreach ($mod['permissions'] as $permCode) {
                $perm = Permission::firstOrCreate(
                    ['code' => $permCode],
                    ['description' => 'Izin modul '.Str::headline($permCode)]
                );
                $permIds[] = $perm->id;
            }

            $role->permissions()->syncWithoutDetaching($permIds);
            if ($superAdminRole) {
                $superAdminRole->permissions()->syncWithoutDetaching($permIds);
            }

            $user = User::where('email', $mod['email'])
                ->orWhere('username', $mod['username'])
                ->first();

            if (! $user) {
                $user = User::create([
                    'school_id' => $school->id,
                    'username' => $mod['username'],
                    'email' => $mod['email'],
                    'password_hash' => Hash::make($mod['password']),
                    'status' => 'active',
                    'must_change_password' => false,
                ]);
            } else {
                $user->update([
                    'username' => $mod['username'],
                    'email' => $mod['email'],
                    'password_hash' => Hash::make($mod['password']),
                    'status' => 'active',
                    'must_change_password' => false,
                ]);
            }

            $user->roles()->syncWithoutDetaching([$role->id]);
        }
    }
}
