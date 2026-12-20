<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        $permissions = [
            'academic.leave.read' => 'Melihat permohonan izin siswa dalam cakupan yang diizinkan',
            'academic.leave.create' => 'Mengajukan permohonan izin siswa sendiri',
            'academic.leave.decide' => 'Memutuskan permohonan izin siswa dalam cakupan kelas',
        ];

        foreach ($permissions as $code => $description) {
            DB::table('permissions')->updateOrInsert(
                ['code' => $code],
                ['id' => (string) Str::uuid(), 'description' => $description, 'updated_at' => now(), 'created_at' => now()]
            );
        }

        $roleCodes = [
            'teacher' => ['academic.leave.read', 'academic.leave.decide'],
            'tahfidz_teacher' => ['academic.leave.read', 'academic.leave.decide'],
            'homeroom' => ['academic.leave.read', 'academic.leave.decide'],
            'guardian' => ['academic.leave.read', 'academic.leave.create'],
            'student' => ['academic.leave.read', 'academic.leave.create'],
            'super_admin' => ['academic.leave.read', 'academic.leave.create', 'academic.leave.decide'],
            'principal' => ['academic.leave.read', 'academic.leave.decide'],
            'admin_tu' => ['academic.leave.read', 'academic.leave.decide'],
            'admin_kurikulum' => ['academic.leave.read', 'academic.leave.decide'],
        ];

        foreach ($roleCodes as $roleCode => $permissionCodes) {
            $roleId = DB::table('roles')->where('code', $roleCode)->value('id');
            if (! $roleId) {
                continue;
            }

            foreach ($permissionCodes as $permissionCode) {
                $permissionId = DB::table('permissions')->where('code', $permissionCode)->value('id');
                DB::table('role_permissions')->updateOrInsert([
                    'permission_id' => $permissionId,
                    'role_id' => $roleId,
                ], []);
            }
        }
    }

    public function down(): void
    {
        $codes = ['academic.leave.read', 'academic.leave.create', 'academic.leave.decide'];
        $ids = DB::table('permissions')->whereIn('code', $codes)->pluck('id');
        DB::table('role_permissions')->whereIn('permission_id', $ids)->delete();
        DB::table('permissions')->whereIn('id', $ids)->delete();
    }
};
