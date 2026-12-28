<?php

namespace App\Services;

use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentDocument;
use App\Models\StudentStatusHistory;
use App\Models\User;
use App\Services\Concerns\ChecksMasterSchool;
use App\Services\Concerns\ProvisionsLoginAccount;
use App\Services\Integration\StudentLifecycleSyncService;
use App\Support\PaginationHelper;
use App\Support\StudentAudit;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpException;

class StudentService
{
    use ChecksMasterSchool;
    use ProvisionsLoginAccount;

    private function syncDomicile(Student $student): void
    {
        if (! $student->domicile_same_as_ktp) {
            return;
        }
        foreach (['address', 'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code'] as $key) {
            $student->{$key} = $student->{'ktp_'.$key};
        }
    }

    private function ensureUniqueNik(array $data, ?string $except = null): void
    {
        if (isset($data['nik']) && Student::where('nik_hash', Student::hashNik($data['nik']))
            ->when($except, fn ($query) => $query->whereKeyNot($except))->exists()) {
            throw new HttpException(409, 'NIK sudah terdaftar. Periksa kembali identitas siswa.');
        }
    }

    /**
     * BE-MST-02: List students with filters and search.
     * Scoped based on user role and permissions.
     */
    public function listStudents(Request $request): LengthAwarePaginator
    {
        $user = $request->user();
        $limit = PaginationHelper::clamp($request->query('limit'), 20);

        $query = Student::with([
            'photoFile',
            'classes' => function ($q) {
                $q->whereNull('class_students.left_at');
            },
        ]);

        // Role & Scoping restrictions
        $this->applyDataScoping($query, $user);

        // Filter by without_class (siswa belum memiliki rombel aktif)
        if ($request->boolean('without_class')) {
            $academicYearId = $request->query('academic_year_id');
            $query->whereDoesntHave('classes', function ($q) use ($academicYearId) {
                $q->whereNull('class_students.left_at');
                if ($academicYearId) {
                    $q->where('classes.academic_year_id', $academicYearId);
                }
            });
        }

        $this->applyStudentFiltersAndSort($query, $request);

        return $query->paginate($limit);
    }

    /**
     * Terapkan filter Dapodik, domisili (termasuk dalam/luar kota), dan pengurutan yang aman (allowlist).
     */
    protected function applyStudentFiltersAndSort($query, Request $request): void
    {
        $status = $request->query('status');
        $classId = $request->query('class_id');
        $q = trim((string) $request->query('q', ''));
        $gender = strtoupper(trim((string) $request->query('gender', '')));
        $birthMonth = (int) $request->query('birth_month', 0);
        $birthYear = (int) $request->query('birth_year', 0);
        $entryYear = (int) $request->query('entry_year', 0);
        $religion = trim((string) $request->query('religion', ''));
        $programType = strtolower(trim((string) $request->query('program_type', '')));
        $livingWith = trim((string) $request->query('living_with', ''));
        $regionScope = strtolower(trim((string) $request->query('region_scope', '')));
        $city = trim((string) $request->query('city', ''));
        $district = trim((string) $request->query('district', ''));
        $village = trim((string) $request->query('village', ''));

        if ($classId) {
            $query->whereHas('classes', function ($sub) use ($classId) {
                $sub->where('classes.id', $classId)
                    ->whereNull('class_students.left_at');
            });
        }

        if ($status) {
            if ($status === 'mutasi_keluar') {
                $query->whereIn('status', ['mutasi_keluar', 'pindah', 'keluar']);
            } elseif (in_array(strtolower($status), ['aktif', 'active'], true)) {
                $query->whereIn('status', ['aktif', 'active']);
            } else {
                $query->where('status', $status);
            }
        }

        if ($request->has('has_account') && $request->query('has_account') !== '') {
            $hasAccount = filter_var($request->query('has_account'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($hasAccount === true) {
                $query->whereNotNull('user_id');
            } elseif ($hasAccount === false) {
                $query->whereNull('user_id');
            }
        }

        if (in_array($gender, ['L', 'P'], true)) {
            $query->where('gender', $gender);
        }

        if ($birthMonth >= 1 && $birthMonth <= 12) {
            $query->whereMonth('birth_date', $birthMonth);
        }

        if ($birthYear >= 1990 && $birthYear <= 2100) {
            $query->whereYear('birth_date', $birthYear);
        }

        if ($entryYear >= 1990 && $entryYear <= 2100) {
            $query->whereYear('entry_date', $entryYear);
        }

        if ($religion !== '') {
            $query->whereRaw('LOWER(COALESCE(religion, \'\')) = ?', [strtolower($religion)]);
        }

        if ($programType !== '') {
            $query->where('program_type', $programType);
        }

        if ($livingWith !== '') {
            $query->whereRaw('LOWER(COALESCE(living_with, \'\')) LIKE ?', ['%'.strtolower($livingWith).'%']);
        }

        // Filter Dalam Kota vs Luar Kota (basis sekolah: Kota Malang)
        if ($regionScope === 'dalam_kota') {
            $query->whereRaw('LOWER(COALESCE(city, ktp_city, \'\')) LIKE ?', ['%kota malang%']);
        } elseif ($regionScope === 'luar_kota') {
            $query->where(function ($sub) {
                $sub->whereRaw('TRIM(COALESCE(city, ktp_city, \'\')) <> \'\'')
                    ->whereRaw('LOWER(COALESCE(city, ktp_city, \'\')) NOT LIKE ?', ['%kota malang%']);
            });
        }

        if ($city !== '') {
            $pattern = '%'.strtolower($city).'%';
            $query->where(function ($sub) use ($pattern) {
                $sub->whereRaw('LOWER(COALESCE(city, \'\')) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(COALESCE(ktp_city, \'\')) LIKE ?', [$pattern]);
            });
        }

        if ($district !== '') {
            $pattern = '%'.strtolower($district).'%';
            $query->where(function ($sub) use ($pattern) {
                $sub->whereRaw('LOWER(COALESCE(district, \'\')) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(COALESCE(ktp_district, \'\')) LIKE ?', [$pattern]);
            });
        }

        if ($village !== '') {
            $pattern = '%'.strtolower($village).'%';
            $query->where(function ($sub) use ($pattern) {
                $sub->whereRaw('LOWER(COALESCE(village, \'\')) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(COALESCE(ktp_village, \'\')) LIKE ?', [$pattern]);
            });
        }

        // Search q (nis, nisn, full_name, origin_school_name, city, district, guardian name)
        if ($q !== '') {
            $lowerQ = '%'.strtolower($q).'%';
            $query->where(function ($sub) use ($q, $lowerQ) {
                $sub->where('nis', 'like', "%{$q}%")
                    ->orWhere('nisn', 'like', "%{$q}%")
                    ->orWhereRaw('LOWER(full_name) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(origin_school_name, \'\')) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(city, \'\')) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(district, \'\')) LIKE ?', [$lowerQ])
                    ->orWhereHas('guardians', function ($gq) use ($lowerQ) {
                        $gq->whereRaw('LOWER(full_name) LIKE ?', [$lowerQ]);
                    });
            });
        }

        // Allowlist pengurutan (Sort By)
        $sortBy = (string) $request->query('sort_by', 'full_name');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        switch ($sortBy) {
            case 'birth_month':
                if (DB::getDriverName() === 'pgsql') {
                    $query->orderByRaw("EXTRACT(MONTH FROM birth_date) {$sortDir} NULLS LAST")
                        ->orderBy('birth_date', $sortDir)
                        ->orderBy('full_name', 'asc');
                } else {
                    $query->orderByRaw("CAST(strftime('%m', birth_date) AS INTEGER) {$sortDir}")
                        ->orderBy('birth_date', $sortDir)
                        ->orderBy('full_name', 'asc');
                }
                break;
            case 'city':
                $query->orderByRaw("LOWER(COALESCE(city, ktp_city, '')) {$sortDir}")
                    ->orderByRaw("LOWER(COALESCE(district, ktp_district, '')) asc")
                    ->orderBy('full_name', 'asc');
                break;
            case 'district':
                $query->orderByRaw("LOWER(COALESCE(district, ktp_district, '')) {$sortDir}")
                    ->orderByRaw("LOWER(COALESCE(village, ktp_village, '')) asc")
                    ->orderBy('full_name', 'asc');
                break;
            case 'class_name':
                $classSubquery = '(SELECT c.name FROM class_students cs JOIN classes c ON c.id = cs.class_id WHERE cs.student_id = students.id AND cs.left_at IS NULL ORDER BY cs.joined_at DESC LIMIT 1)';
                if (DB::getDriverName() === 'pgsql') {
                    $query->orderByRaw("{$classSubquery} {$sortDir} NULLS LAST")
                        ->orderBy('full_name', 'asc');
                } else {
                    $query->orderByRaw("{$classSubquery} {$sortDir}")
                        ->orderBy('full_name', 'asc');
                }
                break;
            case 'status':
            case 'nis':
            case 'nisn':
            case 'gender':
            case 'birth_date':
            case 'religion':
            case 'program_type':
            case 'entry_date':
            case 'origin_school_name':
                if (DB::getDriverName() === 'pgsql') {
                    $query->orderByRaw("{$sortBy} {$sortDir} NULLS LAST")->orderBy('full_name', 'asc');
                } else {
                    $query->orderBy($sortBy, $sortDir)->orderBy('full_name', 'asc');
                }
                break;
            case 'full_name':
            default:
                $query->orderBy('full_name', $sortDir);
                break;
        }
    }

    /**
     * BE-MST-02: Get single student detail with IDOR verification.
     */
    public function getStudent(string $id, Request $request): Student
    {
        $student = Student::with([
            'user',
            'photoFile',
            'classes' => function ($q) {
                $q->whereNull('class_students.left_at');
            },
            'guardians' => fn ($guardians) => $guardians->when($this->schoolScope($request->user()), fn ($query, $school) => $query->where('guardians.school_id', $school)),
            'guardians.user',
            'documents.file',
            'statusHistory' => function ($q) {
                $q->orderBy('effective_date', 'desc')->orderBy('created_at', 'desc');
            },
        ])->findOrFail($id);

        $this->verifyStudentAccess($student, $request->user());

        return $student;
    }

    /**
     * BE-MST-02: Create new student with initial status history and encrypted NIK.
     */
    public function createStudent(array $data, Request $request): Student
    {
        return DB::transaction(function () use ($data, $request) {
            $this->ensureUniqueNik($data);
            $status = $data['status'] ?? 'aktif';

            $payload = [
                'school_id' => $this->schoolScope($request->user()) ?? $request->user()->school_id,
                'nis' => $data['nis'],
                'nisn' => $data['nisn'],
                'nik_enc' => $data['nik'],
                'kk_number_enc' => $data['kk_number'] ?? null,
                'full_name' => $data['full_name'],
                'gender' => $data['gender'],
                'birth_place' => $data['birth_place'],
                'birth_date' => $data['birth_date'],
                'religion' => $data['religion'] ?? null,
                'address' => $data['address'] ?? null,
                'photo_file_id' => $data['photo_file_id'] ?? null,
                'status' => $status,
                'entry_date' => $data['entry_date'],
                'program_type' => $data['program_type'] ?? 'reguler',
            ];

            $optionalFields = [
                'akta_reg_no', 'nickname', 'special_needs', 'phone', 'whatsapp_number',
                'email', 'nationality', 'child_order', 'siblings_count', 'siblings_step_count',
                'siblings_foster_count', 'blood_type', 'orphan_status', 'home_language',
                'living_with', 'distance_km', 'travel_time_minutes', 'transportation_mode',
                'medical_history', 'physical_disability', 'height_cm', 'weight_kg',
                'head_circumference_cm', 'paud_formal', 'paud_nonformal', 'paud_school_name',
                'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code',
                'domicile_same_as_ktp', 'ktp_address', 'ktp_rt_rw', 'ktp_dusun', 'ktp_village', 'ktp_district',
                'ktp_city', 'ktp_province', 'ktp_postal_code',
                'origin_school_name', 'origin_school_npsn', 'origin_school_address',
                'sd_district', 'sd_city', 'sd_province', 'sd_study_duration_years',
                'transfer_from_school', 'transfer_from_npsn', 'transfer_from_district',
                'transfer_from_city', 'transfer_from_province', 'transfer_from_grade',
                'transfer_letter_number', 'transfer_letter_date', 'transfer_date', 'transfer_reason',
                'admission_type', 'admission_grade_level', 'acceptance_decree_no',
                'hobby', 'aspiration', 'arts_interest', 'sports_interest',
                'organization_interest', 'important_notes',
                'graduation_year', 'ijazah_number', 'ijazah_date', 'skhun_number',
            ];

            foreach ($optionalFields as $field) {
                if (array_key_exists($field, $data)) {
                    $payload[$field] = $data[$field];
                }
            }

            $student = new Student($payload);
            $this->syncDomicile($student);
            $student->save();

            // Initial status history entry
            StudentStatusHistory::create([
                'student_id' => $student->id,
                'status' => $status,
                'reason' => 'Pendaftaran siswa baru',
                'effective_date' => $data['entry_date'],
            ]);

            $this->logAudit(
                $request->user()?->id,
                'student.created',
                'Student',
                $student->id,
                null,
                $student->toArray(),
                $request
            );

            return $student;
        });
    }

    /**
     * BE-MST-02: Update student details and track status change if applicable.
     */
    /**
     * Buat / setel ulang akun login portal siswa.
     * Tanpa ini, siswa hasil input admin tidak punya akun untuk masuk portal.
     */
    public function createOrResetAccount(string $id, array $data, Request $request): Student
    {
        return DB::transaction(function () use ($id, $data, $request) {
            $student = Student::with('user')->lockForUpdate()->findOrFail($id);
            $this->checkSchoolAccess($request->user(), $student->school_id);
            $schoolId = $student->school_id ?? $request->user()?->school_id;

            if ($student->user) {
                $this->checkPortalAccount($student->user, $student->school_id, 'student');
            }
            $user = $this->upsertLoginAccount(
                person: $student,
                roleCode: 'student',
                roleName: 'Siswa',
                data: $data,
                schoolId: $schoolId,
                phone: null,
                usernameFallback: 'siswa_'.preg_replace('/\D/', '', (string) $student->nis),
            );

            $this->logAudit(
                $request->user()?->id,
                'student.account_provisioned',
                'Student',
                $student->id,
                null,
                ['user_id' => $user->id, 'username' => $user->username],
                $request
            );

            return $student->load('user');
        });
    }

    public function updateStudent(string $id, array $data, Request $request): Student
    {
        return DB::transaction(function () use ($id, $data, $request) {
            $student = Student::findOrFail($id);
            $this->checkSchoolAccess($request->user(), $student->school_id);
            $oldValue = $student->toArray();

            $newStatus = $data['status'] ?? null;
            if ($newStatus && $newStatus !== $student->status) {
                $effectiveDate = $data['status_effective_date'] ?? now()->toDateString();
                $reason = $data['status_reason'] ?? 'Perubahan status siswa';

                $this->applyStatusTransition($student, $newStatus, $effectiveDate, [
                    'reason' => $reason,
                    'destination_school' => $data['mutation_destination'] ?? $data['graduation_destination'] ?? null,
                    'letter_number' => $data['mutation_letter_no'] ?? $data['ijazah_number'] ?? null,
                ]);
            }

            $this->ensureUniqueNik($data, $id);
            if (isset($data['nik'])) {
                $student->nik_enc = $data['nik'];
            }
            if (isset($data['kk_number'])) {
                $student->kk_number_enc = $data['kk_number'];
            }

            $fields = [
                'nis', 'nisn', 'akta_reg_no', 'full_name', 'nickname', 'gender', 'birth_place',
                'birth_date', 'religion', 'special_needs', 'address', 'phone', 'whatsapp_number',
                'email', 'nationality', 'child_order', 'siblings_count', 'siblings_step_count',
                'siblings_foster_count', 'blood_type', 'orphan_status', 'home_language',
                'living_with', 'distance_km', 'travel_time_minutes', 'transportation_mode',
                'medical_history', 'physical_disability', 'height_cm', 'weight_kg',
                'head_circumference_cm', 'paud_formal', 'paud_nonformal', 'paud_school_name',
                'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code',
                'domicile_same_as_ktp', 'ktp_address', 'ktp_rt_rw', 'ktp_dusun', 'ktp_village', 'ktp_district',
                'ktp_city', 'ktp_province', 'ktp_postal_code',
                'origin_school_name', 'origin_school_npsn', 'origin_school_address',
                'sd_district', 'sd_city', 'sd_province', 'sd_study_duration_years',
                'transfer_from_school', 'transfer_from_npsn', 'transfer_from_district',
                'transfer_from_city', 'transfer_from_province', 'transfer_from_grade',
                'transfer_letter_number', 'transfer_letter_date', 'transfer_date', 'transfer_reason',
                'admission_type', 'admission_grade_level', 'acceptance_decree_no',
                'hobby', 'aspiration', 'arts_interest', 'sports_interest',
                'organization_interest', 'important_notes',
                'graduation_year', 'ijazah_number', 'ijazah_date', 'skhun_number',
                'graduation_destination', 'mutation_destination', 'mutation_letter_no', 'mutation_reason',
                'previous_academic_scores', 'photo_file_id',
                'entry_date', 'graduated_at', 'program_type',
            ];

            foreach ($fields as $field) {
                if (array_key_exists($field, $data)) {
                    $student->{$field} = $data[$field];
                }
            }

            $this->syncDomicile($student);
            $student->save();

            $this->logAudit(
                $request->user()?->id,
                'student.updated',
                'Student',
                $student->id,
                $oldValue,
                $student->toArray(),
                $request
            );

            return $student;
        });
    }

    /**
     * BE-MST-02: Change student status specifically with reason and effective date.
     */
    public function changeStudentStatus(string $id, array $data, Request $request): Student
    {
        return DB::transaction(function () use ($id, $data, $request) {
            $student = Student::findOrFail($id);
            $this->checkSchoolAccess($request->user(), $student->school_id);
            $oldStatus = $student->status;
            $newStatus = $data['status'];

            $this->applyStatusTransition($student, $newStatus, $data['effective_date'], $data);
            $student->save();

            $this->logAudit(
                $request->user()?->id,
                'student.status_changed',
                'Student',
                $student->id,
                ['status' => $oldStatus],
                [
                    'status' => $newStatus,
                    'reason' => $data['reason'] ?? null,
                    'effective_date' => $data['effective_date'],
                ],
                $request
            );

            return $student;
        });
    }

    /**
     * Terapkan transisi status formal, catat riwayat, dan tutup penempatan kelas aktif saat keluar/lulus.
     */
    protected function applyStatusTransition(Student $student, string $newStatus, string $effectiveDate, array $meta = []): void
    {
        $student->status = $newStatus;

        if ($newStatus === 'lulus') {
            if (! $student->graduated_at) {
                $student->graduated_at = $effectiveDate;
            }
            if (! empty($meta['ijazah_number'])) {
                $student->ijazah_number = $meta['ijazah_number'];
            }
            if (! empty($meta['ijazah_date'])) {
                $student->ijazah_date = $meta['ijazah_date'];
            }
            if (! empty($meta['destination_school'])) {
                $student->graduation_destination = $meta['destination_school'];
            }
        } elseif (in_array($newStatus, ['mutasi_keluar', 'pindah', 'keluar'], true)) {
            if (! empty($meta['destination_school'])) {
                $student->mutation_destination = $meta['destination_school'];
            }
            if (! empty($meta['letter_number'])) {
                $student->mutation_letter_no = $meta['letter_number'];
            }
            if (! empty($meta['reason'])) {
                $student->mutation_reason = $meta['reason'];
            }
        }

        if ($newStatus !== 'aktif') {
            DB::table('class_students')
                ->where('student_id', $student->id)
                ->whereNull('left_at')
                ->update([
                    'left_at' => $effectiveDate,
                    'updated_at' => now(),
                ]);
        }

        StudentStatusHistory::create([
            'student_id' => $student->id,
            'status' => $newStatus,
            'reason' => $meta['reason'] ?? null,
            'destination_school' => $meta['destination_school'] ?? null,
            'letter_number' => $meta['letter_number'] ?? null,
            'effective_date' => $effectiveDate,
        ]);
    }

    /**
     * BE-MST-02: Get status history of student.
     */
    public function getStatusHistory(string $id, Request $request): Collection
    {
        $student = Student::findOrFail($id);
        $this->checkSchoolAccess($request->user(), $student->school_id);

        $this->verifyStudentAccess($student, $request->user());

        return StudentStatusHistory::where('student_id', $id)
            ->orderBy('effective_date', 'desc')
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * BE-MST-02: Soft delete student.
     */
    public function deleteStudent(string $id, Request $request): void
    {
        $student = Student::findOrFail($id);
        $this->checkSchoolAccess($request->user(), $student->school_id);
        $oldValue = $student->toArray();

        $student->delete();

        $this->logAudit(
            $request->user()?->id,
            'student.deleted',
            'Student',
            $student->id,
            $oldValue,
            null,
            $request
        );
    }

    /**
     * BE-MST-02: Import students from CSV with comprehensive row-by-row validation.
     * Supports mode=upsert (anti-konflik kelas 7/8/9 & ortu) and mode=insert_only (strict).
     */
    public function importStudents(UploadedFile $file, Request $request): array
    {
        $path = $file->getRealPath();
        $handle = fopen($path, 'r');
        if (! $handle) {
            throw new HttpException(400, 'Berkas tidak dapat dibaca.', null, [], 400);
        }

        // Detect delimiter & strip UTF-8 BOM if present
        $firstLine = fgets($handle);
        $delimiter = str_contains((string) $firstLine, ';') ? ';' : ',';
        rewind($handle);

        $header = fgetcsv($handle, 0, $delimiter);
        if (! $header) {
            fclose($handle);
            throw new HttpException(400, 'Berkas CSV kosong atau tidak memiliki baris header.', null, [], 400);
        }

        // Jika baris pertama hanya nomor urut kolom (format Master_Siswa: 1,2,3...), lompati ke baris ke-2
        $nonEmptyFirst = array_filter($header, fn ($v) => trim((string) $v) !== '');
        $allNumericHeader = ! empty($nonEmptyFirst) && count(array_filter($nonEmptyFirst, fn ($v) => ! is_numeric(trim((string) $v)))) === 0;
        if ($allNumericHeader) {
            $secondRow = fgetcsv($handle, 0, $delimiter);
            if ($secondRow) {
                $header = $secondRow;
            }
        }

        // Normalize header keys: trim, lowercase, remove quotes, BOM, & strip Dapodik/Master_Siswa prefixes
        $headerMap = [];
        foreach ($header as $idx => $col) {
            $colClean = preg_replace('/^\xEF\xBB\xBF/', '', (string) $col);
            $colName = strtolower(trim((string) $colClean, " \t\n\r\0\x0B\"'"));
            // Handle merged Dapodik header cells ("Pengunduh: ... NIPD", "Daftar Peserta Didik ... No")
            if (str_contains($colName, 'nipd')) {
                $colName = 'nipd';
            } elseif (str_starts_with($colName, 'daftar peserta didik')) {
                $colName = 'no';
            }
            $sourceHeader = $colName;
            // Strip Master_Siswa numbering prefixes like "1a.", "3.a", "16." followed by dot/space
            $colName = preg_replace('/^\d+(?:\.[a-z]+|[a-z])?\.?\s+/i', '', $colName);
            $colName = preg_replace('/\s*\([^)]*\)/', '', $colName);
            $colName = trim((string) $colName);
            $sourceHeaderAliases = [
                '1a. nama lengkap' => 'full_name',
                '1b. nama panggilan' => 'nickname',
                '2. jenis kelamin' => 'gender',
                '3.a nisn' => 'nisn',
                '4. tempat lahir' => 'birth_place',
                '4.a tanggal lahir' => 'birth_date_day',
                '4.b bulan lahir' => 'birth_month',
                '4c. tahun lahir' => 'birth_year',
                '5. nik (nomor induk kependudukan)' => 'nik',
                '6. nomor kartu keluarga' => 'kk_number_enc',
                '8. agama' => 'religion',
                '9. kewarganegaraan' => 'nationality',
                '10. berkebutuhan khusus' => 'special_needs',
                '11. anak ke' => 'child_order',
                '12a. jumlah saudara kandung' => 'siblings_count',
                '12b. jumlah saudara tiri' => 'siblings_step_count',
                '12c. jumlah saudara angkat' => 'siblings_foster_count',
                '13. golongan darah' => 'blood_type',
                '14.  anak yatim / yatim piatu' => 'orphan_status',
                '15.  bahasa sehari-hari di rumah' => 'home_language',
                '16. nama jalan ( alamat sesuai dengan kk saat mendaftar)' => 'ktp_address',
                '17. nama jalan (domisili siswa)' => 'address',
                '18.  nomor telepon siswa' => 'phone',
                '19.  email siswa' => 'email',
                '20. tinggal dengan orang tua / saudara         \ndi asrama / kost' => 'living_with',
                '22. jarak tempat tinggal ke sekolah' => 'distance_km',
                '22 moda trasportasi ke sekolah' => 'transportation_mode',
                'nama sekolah sd/mi' => 'origin_school_name',
                'program' => 'program_type',
                'tgl masuk' => 'entry_date',
                'tanggal diterima di smp lab um' => 'acceptance_note',
                'nama ayah kandung' => 'father_name',
                'nomer telepon ayah kandung' => 'father_phone',
                'nama ibu kandung' => 'mother_name',
                'nomer telepon ibu kandung' => 'mother_phone',
            ];
            $colName = $sourceHeaderAliases[$sourceHeader] ?? $colName;
            if ($colName !== '' && ! isset($headerMap[$colName])) {
                $headerMap[$colName] = $idx;
            }
        }

        $mode = $request->input('mode', 'insert_only') === 'upsert' ? 'upsert' : 'insert_only';
        $provisionAccounts = $request->boolean('provision_accounts');
        $schoolId = $this->schoolScope($request->user()) ?? $request->user()->school_id;

        // Alias header Bahasa Indonesia, Dapodik & Master_Siswa -> canonical key
        $headerAliases = [
            'nipd' => 'nis',
            'no_induk' => 'nis',
            'no_induk_siswa' => 'nis',
            'nama_lengkap' => 'full_name',
            'nama' => 'full_name',
            'nama_siswa' => 'full_name',
            'nama_panggilan' => 'nickname',
            'jk' => 'gender',
            'jenis_kelamin' => 'gender',
            'tempat_lahir' => 'birth_place',
            'tanggal_lahir' => 'birth_date',
            'tgl_lahir' => 'birth_date',
            'tanggal_masuk' => 'entry_date',
            'tgl_masuk' => 'entry_date',
            'kelas' => 'class_name',
            'kls' => 'class_name',
            'rombel' => 'class_name',
            'rombel_saat_ini' => 'class_name',
            'agama' => 'religion',
            'kewarganegaraan' => 'nationality',
            'berkebutuhan_khusus' => 'special_needs',
            'kebutuhan_khusus' => 'special_needs',
            'golongan_darah' => 'blood_type',
            'keaktifan_siswa' => 'status',
            'alamat' => 'address',
            'nama_jalan' => 'address',
            'kota' => 'city',
            'kabupaten' => 'city',
            'kota/kabupaten' => 'city',
            'kota_kabupaten' => 'city',
            'kecamatan' => 'district',
            'kelurahan' => 'village',
            'kelurahan/desa' => 'village',
            'kelurahan_desa' => 'village',
            'desa' => 'village',
            'kode_pos' => 'postal_code',
            'kodepos' => 'postal_code',
            'jenis_tinggal' => 'living_with',
            'alat_transportasi' => 'transportation_mode',
            'asal_sekolah' => 'origin_school_name',
            'sekolah_asal' => 'origin_school_name',
            'no_kk' => 'kk_number_enc',
            'nomor_kartu_keluarga' => 'kk_number_enc',
            'no_registrasi_akta_lahir' => 'akta_reg_no',
            'reg_akta_lahir' => 'akta_reg_no',
            'no_hp' => 'phone',
            'hp' => 'phone',
            'telepon' => 'phone',
            'nomor_telepon_siswa' => 'phone',
            'wa' => 'whatsapp_number',
            'no_wa' => 'whatsapp_number',
            'whatsapp' => 'whatsapp_number',
            'e_mail' => 'email',
            'email_siswa' => 'email',
            'nama_ayah' => 'father_name',
            'data_ayah_nama' => 'father_name',
            'ayah' => 'father_name',
            'hp_ayah' => 'father_phone',
            'wa_ayah' => 'father_phone',
            'nama_ibu' => 'mother_name',
            'data_ibu_nama' => 'mother_name',
            'ibu' => 'mother_name',
            'hp_ibu' => 'mother_phone',
            'wa_ibu' => 'mother_phone',
            'nama_wali' => 'guardian_name',
            'data_wali_nama' => 'guardian_name',
            'wali' => 'guardian_name',
            'hp_wali' => 'guardian_phone',
            'wa_wali' => 'guardian_phone',
            'program' => 'program_type',
            'birth_month' => 'birth_month',
            'birth_year' => 'birth_year',
            'tanggal_lahir_hari' => 'birth_date_day',
            'bulan_lahir' => 'birth_month',
            'tahun_lahir' => 'birth_year',
            'nama_ayah_kandung' => 'father_name',
            'nomer_telepon_ayah_kandung' => 'father_phone',
            'nama_ibu_kandung' => 'mother_name',
            'nomer_telepon_ibu_kandung' => 'mother_phone',
        ];

        $normalizedHeaderMap = [];
        foreach ($headerMap as $rawCol => $idx) {
            $snake = preg_replace('/[\s\-\/]+/', '_', $rawCol);
            $snake = trim((string) $snake, '_');
            $canonical = $headerAliases[$snake] ?? $snake;
            if (! isset($normalizedHeaderMap[$canonical])) {
                $normalizedHeaderMap[$canonical] = $idx;
            }
        }
        $headerMap = $normalizedHeaderMap;
        $allowPartialMasterSource = isset($headerMap['birth_date_day']) || isset($headerMap['acceptance_note']);

        $requiredHeaders = $mode === 'upsert'
            ? ['full_name']
            : ['nis', 'nisn', 'nik', 'full_name', 'gender', 'birth_place', 'birth_date', 'entry_date'];

        foreach ($requiredHeaders as $req) {
            if (! isset($headerMap[$req])) {
                fclose($handle);
                throw new HttpException(400, "Format kolom CSV tidak sesuai: kolom '{$req}' wajib ada di header.", null, [], 400);
            }
        }

        $parseFlexibleDate = static function (?string $raw): ?string {
            $val = trim((string) $raw);
            if ($val === '') {
                return null;
            }
            if (preg_match('/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/', $val, $m)) {
                return checkdate((int) $m[2], (int) $m[1], (int) $m[3]) ? "{$m[3]}-{$m[2]}-{$m[1]}" : null;
            }
            if (preg_match('/^(\d{4})[\/\-](\d{2})[\/\-](\d{2})$/', $val, $m)) {
                return checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? "{$m[1]}-{$m[2]}-{$m[3]}" : null;
            }

            return null;
        };

        $normalizePhone = static function (?string $raw): ?string {
            $digits = preg_replace('/[^0-9]/', '', (string) $raw);
            if ($digits === '') {
                return null;
            }
            if (str_starts_with($digits, '62')) {
                return '0'.substr($digits, 2);
            }
            if (str_starts_with($digits, '8')) {
                return '0'.$digits;
            }

            return $digits;
        };

        $rowNumber = 1; // header is row 1
        $errors = [];
        $recordsToProcess = [];
        $seenNis = [];
        $seenNisn = [];

        $seenNik = [];

        while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
            $rowNumber++;

            // Skip empty rows
            if (count(array_filter($row)) === 0) {
                continue;
            }

            $rowData = [];
            foreach ($headerMap as $key => $index) {
                $rowData[$key] = isset($row[$index]) ? trim($row[$index]) : '';
            }

            $rowErrors = [];
            $nisVal = $rowData['nis'] ?? '';
            $nisnVal = $rowData['nisn'] ?? '';

            // 1. NIS validation
            if ($nisVal === '') {
                $rowErrors[] = 'NIS wajib diisi';
            } elseif (isset($seenNis[$nisVal])) {
                $rowErrors[] = "NIS '{$nisVal}' duplikat di dalam berkas";
            } else {
                $seenNis[$nisVal] = true;
            }

            // 2. NISN validation
            if ($nisnVal === '' && ($mode !== 'upsert' || ! $allowPartialMasterSource)) {
                $rowErrors[] = 'NISN wajib diisi';
            } elseif ($nisnVal !== '' && isset($seenNisn[$nisnVal])) {
                $rowErrors[] = "NISN '{$nisnVal}' duplikat di dalam berkas";
            } elseif ($nisnVal !== '') {
                $seenNisn[$nisnVal] = true;
            }

            $nikVal = trim((string) ($rowData['nik'] ?? ''));
            if ($nikVal === '' && ($mode !== 'upsert' || ! $allowPartialMasterSource)) {
                $rowErrors[] = 'NIK wajib diisi dengan 16 digit angka';
            } elseif ($nikVal !== '' && (! preg_match('/^[0-9]{16}$/', $nikVal) || $nikVal === str_repeat('0', 16))) {
                $rowErrors[] = 'NIK wajib diisi dengan 16 digit angka';
            } elseif ($nikVal !== '' && isset($seenNik[$nikVal])) {
                $rowErrors[] = 'NIK duplikat di dalam berkas';
            } elseif ($nikVal !== '') {
                $seenNik[$nikVal] = true;
            }

            // 4. Nama lengkap
            if (empty($rowData['full_name'])) {
                $rowErrors[] = 'Nama lengkap wajib diisi';
            }

            // 5. Gender (mendukung L/P/Laki-laki/Perempuan)
            $rawGender = strtoupper(trim((string) ($rowData['gender'] ?? '')));
            if (in_array($rawGender, ['L', 'LAKI-LAKI', 'LAKI', 'M'], true)) {
                $gender = 'L';
            } elseif (in_array($rawGender, ['P', 'PEREMPUAN', 'WANITA', 'F'], true)) {
                $gender = 'P';
            } else {
                if ($mode !== 'upsert' || ! $allowPartialMasterSource) {
                    $rowErrors[] = 'Jenis kelamin harus L/P atau Laki-laki/Perempuan';
                }
                $gender = null;
            }

            $parsedBirthDate = $parseFlexibleDate($rowData['birth_date'] ?? '');
            if (! $parsedBirthDate && isset($rowData['birth_date_day'], $rowData['birth_month'], $rowData['birth_year'])) {
                $birthDay = (int) $rowData['birth_date_day'];
                $birthMonth = (int) $rowData['birth_month'];
                $birthYear = (int) $rowData['birth_year'];
                if ($birthDay > 0 && $birthMonth > 0 && $birthYear > 0 && checkdate($birthMonth, $birthDay, $birthYear)) {
                    $parsedBirthDate = sprintf('%04d-%02d-%02d', $birthYear, $birthMonth, $birthDay);
                }
            }
            if ((! $parsedBirthDate || $parsedBirthDate >= now()->toDateString())
                && ($mode !== 'upsert' || ! $allowPartialMasterSource)) {
                $rowErrors[] = 'Tanggal lahir harus valid dan sebelum hari ini';
            }
            $birthPlaceVal = trim((string) ($rowData['birth_place'] ?? ''));
            if ($birthPlaceVal === '' && ($mode !== 'upsert' || ! $allowPartialMasterSource)) {
                $rowErrors[] = 'Tempat lahir wajib diisi';
            }
            $parsedEntryDate = $parseFlexibleDate($rowData['entry_date'] ?? '');
            if ((! $parsedEntryDate && ($mode !== 'upsert' || ! $allowPartialMasterSource))
                || ($parsedBirthDate && $parsedEntryDate && $parsedEntryDate <= $parsedBirthDate)) {
                $rowErrors[] = 'Tanggal masuk harus valid dan setelah tanggal lahir';
            }

            if (! empty($rowErrors)) {
                $errors[] = [
                    'row' => $rowNumber,
                    'messages' => $rowErrors,
                ];
            } else {
                $recordsToProcess[] = [
                    'row' => $rowNumber,
                    'nis' => $nisVal,
                    'nisn' => $nisnVal,
                    'nik' => $nikVal,
                    'full_name' => $rowData['full_name'],
                    'gender' => $gender,
                    'birth_place' => $birthPlaceVal,
                    'birth_date' => $parsedBirthDate,
                    'religion' => ($rowData['religion'] ?? '') !== '' ? $rowData['religion'] : null,
                    'address' => ($rowData['address'] ?? '') !== '' ? $rowData['address'] : null,
                    'phone' => $normalizePhone($rowData['phone'] ?? ''),
                    'whatsapp_number' => $normalizePhone($rowData['whatsapp_number'] ?? ''),
                    'email' => ($rowData['email'] ?? '') !== '' ? $rowData['email'] : null,
                    'city' => ($rowData['city'] ?? '') !== '' ? $rowData['city'] : null,
                    'district' => ($rowData['district'] ?? '') !== '' ? $rowData['district'] : null,
                    'village' => ($rowData['village'] ?? '') !== '' ? $rowData['village'] : null,
                    'origin_school_name' => ($rowData['origin_school_name'] ?? '') !== '' ? $rowData['origin_school_name'] : null,
                    'program_type' => ($rowData['program_type'] ?? '') !== '' ? strtolower($rowData['program_type']) : null,
                    'entry_date' => $parsedEntryDate,
                    'status' => ! empty($rowData['status']) ? strtolower($rowData['status']) : 'aktif',
                    'class_name' => ($rowData['class_name'] ?? '') !== '' ? trim($rowData['class_name']) : null,
                    'father_name' => ($rowData['father_name'] ?? '') !== '' ? $rowData['father_name'] : null,
                    'father_phone' => $normalizePhone($rowData['father_phone'] ?? ''),
                    'mother_name' => ($rowData['mother_name'] ?? '') !== '' ? $rowData['mother_name'] : null,
                    'mother_phone' => $normalizePhone($rowData['mother_phone'] ?? ''),
                    'guardian_name' => ($rowData['guardian_name'] ?? '') !== '' ? $rowData['guardian_name'] : null,
                    'guardian_phone' => $normalizePhone($rowData['guardian_phone'] ?? ''),
                ];
            }
        }

        fclose($handle);

        // Resolve only identities present in this upload. A partial match must never merge two children.
        foreach (array_chunk($recordsToProcess, 500) as $chunk) {
            $matches = Student::query()->where(function ($query) use ($chunk) {
                $query->whereIn('nis', array_column($chunk, 'nis'));
                $nisnValues = array_values(array_filter(array_column($chunk, 'nisn'), fn ($value) => $value !== null && $value !== ''));
                if ($nisnValues !== []) {
                    $query->orWhereIn('nisn', $nisnValues);
                }
                $nikValues = array_values(array_filter(array_column($chunk, 'nik'), fn ($value) => $value !== null && $value !== ''));
                if ($nikValues !== []) {
                    $query->orWhereIn('nik_hash', array_map([Student::class, 'hashNik'], $nikValues));
                }
            })->get(['id', 'school_id', 'nis', 'nisn', 'nik_hash']);
            $byNis = $matches->keyBy('nis');
            $byNisn = $matches->keyBy('nisn');
            $byNik = $matches->keyBy('nik_hash');
            foreach ($chunk as $record) {
                $match = $byNis->get($record['nis']);
                $other = $byNisn->get($record['nisn']);
                $identity = ! empty($record['nik']) ? $byNik->get(Student::hashNik($record['nik'])) : null;
                $identityMatches = collect([$match, $other, $identity])->filter()->unique('id');
                if ($identityMatches->isEmpty()) {
                    continue;
                }
                if ($identityMatches->count() > 1 || $identityMatches->first()->school_id !== $schoolId) {
                    $errors[] = ['row' => $record['row'], 'messages' => ['NIS, NISN atau NIK telah digunakan atau tidak cocok.']];

                    continue;
                }
                $resolved = $identityMatches->first();
                if ($mode !== 'upsert' || $resolved->nis !== $record['nis']
                    || ($record['nisn'] !== '' && $resolved->nisn !== $record['nisn'])
                    || ($record['nik'] !== '' && $resolved->nik_hash !== Student::hashNik($record['nik']))) {
                    $errors[] = ['row' => $record['row'], 'messages' => ['NIS, NISN atau NIK telah digunakan atau tidak cocok.']];
                }
            }
        }

        if (! empty($errors)) {
            usort($errors, fn ($left, $right) => $left['row'] <=> $right['row']);

            return [
                'success' => false,
                'total' => $rowNumber - 1,
                'imported' => 0,
                'updated' => 0,
                'failed' => count($errors),
                'errors' => $errors,
            ];
        }

        $stats = [
            'inserted' => 0,
            'updated' => 0,
            'classes_assigned' => 0,
            'guardians_linked' => 0,
            'accounts_created' => 0,
            'credentials' => [],
        ];

        DB::transaction(function () use ($recordsToProcess, $mode, $provisionAccounts, $schoolId, $request, &$stats) {
            $syncService = app(StudentLifecycleSyncService::class);
            $actor = $request->user();

            foreach ($recordsToProcess as $item) {
                $existing = null;
                if ($mode === 'upsert') {
                    $existing = Student::where('school_id', $schoolId)
                        ->where('nis', $item['nis'])->lockForUpdate()
                        ->first();
                    if ($existing && $item['nisn'] !== '' && $existing->nisn !== $item['nisn']) {
                        throw new HttpException(422, 'NISN tidak cocok dengan NIS pada baris '.$item['row'].'.');
                    }
                    if ($existing && $item['nik'] !== '' && $existing->nik_hash !== Student::hashNik($item['nik'])) {
                        throw new HttpException(422, 'NIK tidak cocok dengan NIS pada baris '.$item['row'].'.');
                    }
                }

                if ($existing) {
                    // Non-destructive merge: hanya isi kolom yang masih kosong agar data lengkap tidak tertimpa
                    $mergeFields = [
                        'religion', 'address', 'phone', 'whatsapp_number', 'email',
                        'city', 'district', 'village', 'origin_school_name', 'program_type',
                    ];
                    $dirty = false;
                    foreach ($mergeFields as $field) {
                        if (empty($existing->{$field}) && ! empty($item[$field])) {
                            $existing->{$field} = $item[$field];
                            $dirty = true;
                        }
                    }
                    if ($dirty) {
                        $existing->save();
                    }
                    $student = $existing;
                    $stats['updated']++;
                } else {
                    $student = Student::create([
                        'school_id' => $schoolId,
                        'nis' => $item['nis'],
                        'nisn' => $item['nisn'] !== '' ? $item['nisn'] : null,
                        'nik_enc' => $item['nik'] !== '' ? $item['nik'] : null,
                        'full_name' => $item['full_name'],
                        'gender' => $item['gender'],
                        'birth_place' => $item['birth_place'],
                        'birth_date' => $item['birth_date'],
                        'religion' => $item['religion'],
                        'address' => $item['address'],
                        'phone' => $item['phone'],
                        'whatsapp_number' => $item['whatsapp_number'],
                        'email' => $item['email'],
                        'city' => $item['city'],
                        'district' => $item['district'],
                        'village' => $item['village'],
                        'origin_school_name' => $item['origin_school_name'],
                        'program_type' => $item['program_type'] ?? 'reguler',
                        'status' => $item['status'],
                        'entry_date' => $item['entry_date'],
                    ]);

                    if ($item['entry_date']) {
                        StudentStatusHistory::create([
                            'student_id' => $student->id,
                            'status' => $item['status'],
                            'reason' => 'Import data siswa',
                            'effective_date' => $item['entry_date'],
                        ]);
                    }
                    $stats['inserted']++;
                }

                // Penempatan kelas otomatis jika class_name diisi (auto-buat kelas di T.A. aktif jika belum ada)
                if (! empty($item['class_name'])) {
                    $class = SchoolClass::query()
                        ->where('school_id', $schoolId)
                        ->whereIn('academic_year_id', AcademicYear::select('id')->where('school_id', $schoolId)->where('is_active', true))
                        ->lockForUpdate()
                        ->whereRaw('LOWER(name) = ?', [strtolower($item['class_name'])])
                        ->latest()
                        ->first();

                    if (! $class && $mode === 'upsert') {
                        $activeYear = AcademicYear::query()
                            ->where('school_id', $schoolId)
                            ->where('is_active', true)
                            ->first();

                        if ($activeYear) {
                            preg_match('/^(\d+)/', $item['class_name'], $lvlMatch);
                            $lvlNum = isset($lvlMatch[1]) ? (int) $lvlMatch[1] : 7;
                            $gradeLevel = GradeLevel::firstOrCreate(
                                ['school_id' => $schoolId, 'name' => 'Kelas '.$lvlNum],
                                ['sort_order' => $lvlNum]
                            );
                            $class = SchoolClass::create([
                                'school_id' => $schoolId,
                                'academic_year_id' => $activeYear->id,
                                'grade_level_id' => $gradeLevel->id,
                                'name' => $item['class_name'],
                                'capacity' => 36,
                            ]);
                        }
                    }

                    if (! $class) {
                        throw new HttpException(422, 'Periksa kelas dan tahun ajaran aktif pada baris '.$item['row'].'.');
                    }
                    $alreadyInClass = ClassStudent::where('student_id', $student->id)
                        ->where('class_id', $class->id)
                        ->whereNull('left_at')
                        ->exists();

                    if (! $alreadyInClass) {
                        if ($class->students()->whereNull('class_students.left_at')->count() >= $class->capacity) {
                            throw new HttpException(422, 'Kapasitas kelas penuh pada baris '.$item['row'].'.');
                        }
                        if ($student->classes()->where('academic_year_id', $class->academic_year_id)->whereNull('class_students.left_at')->exists()) {
                            throw new HttpException(422, 'Siswa sudah terdaftar di kelas lain pada baris '.$item['row'].'. Gunakan menu pindah kelas.');
                        }

                        $joinedAt = $item['entry_date'] ?? AcademicYear::whereKey($class->academic_year_id)->value('start_date') ?? now()->toDateString();
                        ClassStudent::create([
                            'class_id' => $class->id,
                            'student_id' => $student->id,
                            'joined_at' => $joinedAt,
                        ]);
                        $stats['classes_assigned']++;
                    }
                }

                // Sinkronisasi orang tua / wali anti-konflik (reuse saudara kandung)
                $guardianSpecs = [
                    ['relationship' => 'ayah', 'name' => $item['father_name'], 'phone' => $item['father_phone'], 'primary' => true],
                    ['relationship' => 'ibu', 'name' => $item['mother_name'], 'phone' => $item['mother_phone'], 'primary' => empty($item['father_name'])],
                    ['relationship' => 'wali', 'name' => $item['guardian_name'], 'phone' => $item['guardian_phone'], 'primary' => empty($item['father_name']) && empty($item['mother_name'])],
                ];

                $primaryGuardian = null;
                foreach ($guardianSpecs as $spec) {
                    if (empty($spec['name'])) {
                        continue;
                    }
                    $phoneClean = preg_replace('/\s+/', '', (string) ($spec['phone'] ?? ''));
                    $guardianQuery = Guardian::query()
                        ->where('school_id', $schoolId);

                    if ($phoneClean !== '') {
                        $guardian = (clone $guardianQuery)
                            ->where(function ($q) use ($phoneClean) {
                                $q->where('phone', $phoneClean)->orWhere('whatsapp_number', $phoneClean);
                            })
                            ->whereRaw('LOWER(full_name) = ?', [strtolower($spec['name'])])
                            ->first();
                    } else {
                        // A shared name alone is not proof of guardianship.
                        $guardian = $student->guardians()->where('guardians.school_id', $schoolId)
                            ->whereRaw('LOWER(full_name) = ?', [strtolower($spec['name'])])
                            ->first();
                    }

                    if (! $guardian) {
                        $guardian = Guardian::create([
                            'school_id' => $schoolId,
                            'full_name' => $spec['name'],
                            'phone' => $phoneClean !== '' ? $phoneClean : null,
                            'whatsapp_number' => $phoneClean !== '' ? $phoneClean : null,
                            'address' => $item['address'],
                        ]);
                    }

                    if ($spec['primary']) {
                        DB::table('student_guardians')->where('student_id', $student->id)
                            ->where('guardian_id', '!=', $guardian->id)->update(['is_primary' => false]);
                    }
                    $student->guardians()->syncWithoutDetaching([
                        $guardian->id => [
                            'relationship' => $spec['relationship'],
                            'is_primary' => $spec['primary'],
                        ],
                    ]);
                    $stats['guardians_linked']++;

                    if ($spec['primary'] && ! $primaryGuardian) {
                        $primaryGuardian = $guardian;
                    }
                }

                // Sinkronisasi non-destruktif ke UKS & Perpustakaan
                $syncService->syncAfterStudentEnrolled($student, $actor);

                // Buat akun login otomatis jika diminta & belum punya akun (anti-konflik)
                if ($provisionAccounts) {
                    if (! $student->user_id) {
                        $fallback = $student->nisn ?: $student->nis;
                        $temporaryPassword = bin2hex(random_bytes(12));
                        $stuUser = $this->upsertLoginAccount(
                            $student,
                            'student',
                            'Siswa',
                            ['password' => $temporaryPassword, 'username' => $fallback, 'email' => $student->email],
                            $student->school_id,
                            $student->whatsapp_number ?: $student->phone,
                            $fallback
                        );
                        $stats['accounts_created']++;
                        $stats['credentials'][] = [
                            'role' => 'siswa',
                            'name' => $student->full_name,
                            'username' => $stuUser->username,
                            'default_password' => $temporaryPassword,
                        ];
                    }

                    if ($primaryGuardian && ! $primaryGuardian->user_id) {
                        $rawPhone = preg_replace('/\D/', '', (string) ($primaryGuardian->whatsapp_number ?: $primaryGuardian->phone));
                        $gFallback = $rawPhone !== '' ? $rawPhone : 'wali_'.substr((string) $primaryGuardian->id, 0, 8);
                        $temporaryPassword = bin2hex(random_bytes(12));
                        $gUser = $this->upsertLoginAccount(
                            $primaryGuardian,
                            'guardian',
                            'Orang Tua / Wali',
                            ['password' => $temporaryPassword, 'username' => $gFallback, 'email' => $primaryGuardian->email],
                            $primaryGuardian->school_id,
                            $primaryGuardian->whatsapp_number ?: $primaryGuardian->phone,
                            $gFallback
                        );
                        $stats['accounts_created']++;
                        $stats['credentials'][] = [
                            'role' => 'orang_tua',
                            'name' => $primaryGuardian->full_name,
                            'username' => $gUser->username,
                            'default_password' => $temporaryPassword,
                        ];
                    }
                }
            }

            $this->logAudit(
                $request->user()?->id,
                'student.imported',
                'Student',
                null,
                null,
                [
                    'mode' => $mode,
                    'total' => count($recordsToProcess),
                    'inserted' => $stats['inserted'],
                    'updated' => $stats['updated'],
                    'classes_assigned' => $stats['classes_assigned'],
                    'guardians_linked' => $stats['guardians_linked'],
                    'accounts_created' => $stats['accounts_created'],
                ],
                $request
            );
        });

        return [
            'success' => true,
            'mode' => $mode,
            'total' => count($recordsToProcess),
            'imported' => $stats['inserted'],
            'updated' => $stats['updated'],
            'classes_assigned' => $stats['classes_assigned'],
            'guardians_linked' => $stats['guardians_linked'],
            'accounts_created' => $stats['accounts_created'],
            'credentials' => $stats['credentials'],
            'failed' => 0,
            'errors' => [],
        ];
    }

    /**
     * Unduh template CSV resmi untuk upload data siswa kelas 7/8/9 + orang tua anti-konflik.
     */
    public function downloadImportTemplate(): StreamedResponse
    {
        $headers = [
            'nis', 'nisn', 'nik', 'full_name', 'gender', 'birth_place', 'birth_date', 'entry_date',
            'class_name', 'religion', 'address', 'city', 'district', 'village', 'origin_school_name',
            'phone', 'whatsapp_number', 'father_name', 'father_phone', 'mother_name', 'mother_phone',
        ];

        $sample = [
            '202607001', '0091122334', '3573010101130001', 'Contoh Siswa Kelas 7', 'L', 'Malang', '2013-12-05', '2026-07-15',
            '7A', 'Islam', 'Jl. Semarang No. 5', 'Kota Malang', 'Klojen', 'Sumbersari', 'SDN Percobaan 1 Malang',
            '081234567890', '081234567890', 'Nama Ayah Contoh', '081211112222', 'Nama Ibu Contoh', '081233334444',
        ];

        return response()->streamDownload(function () use ($headers, $sample) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers);
            fputcsv($out, $sample);
            fclose($out);
        }, 'template-import-siswa-ortu-kelas.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Pembuatan akun login massal (anti-konflik) untuk siswa kelas 7/8/9 & orang tua yang belum punya akun.
     */
    public function batchProvisionAccounts(Request $request): array
    {
        $user = $request->user();
        $schoolId = $this->schoolScope($user) ?? $user->school_id;
        $classId = $request->input('class_id');
        $includeGuardians = $request->boolean('include_guardians', true);

        $students = Student::with(['user', 'guardians.user'])
            ->where('school_id', $schoolId)
            ->whereIn('status', ['aktif', 'active'])
            ->when($classId, function ($q) use ($classId) {
                $q->whereHas('classes', fn ($cq) => $cq->where('classes.id', $classId)->whereNull('class_students.left_at'));
            })
            ->get();

        $createdStudents = 0;
        $createdGuardians = 0;
        $skipped = 0;
        $credentials = [];

        DB::transaction(function () use ($students, $includeGuardians, &$createdStudents, &$createdGuardians, &$skipped, &$credentials, $request) {
            foreach ($students as $student) {
                if (! $student->user_id) {
                    $fallback = $student->nisn ?: $student->nis;
                    $temporaryPassword = bin2hex(random_bytes(12));
                    $stuUser = $this->upsertLoginAccount(
                        $student,
                        'student',
                        'Siswa',
                        ['password' => $temporaryPassword, 'username' => $fallback, 'email' => $student->email],
                        $student->school_id,
                        $student->whatsapp_number ?: $student->phone,
                        $fallback
                    );
                    $createdStudents++;
                    $credentials[] = [
                        'role' => 'siswa',
                        'nis' => $student->nis,
                        'name' => $student->full_name,
                        'username' => $stuUser->username,
                        'default_password' => $temporaryPassword,
                    ];
                } else {
                    $skipped++;
                }

                if ($includeGuardians) {
                    foreach ($student->guardians as $guardian) {
                        $guardian->refresh();
                        if ($guardian->school_id !== $student->school_id) {
                            throw new HttpException(403, 'Sekolah wali dan siswa tidak sesuai.');
                        }
                        if (! $guardian->user_id) {
                            $rawPhone = preg_replace('/\D/', '', (string) ($guardian->whatsapp_number ?: $guardian->phone));
                            $gFallback = $rawPhone !== '' ? $rawPhone : 'wali_'.substr((string) $guardian->id, 0, 8);
                            $temporaryPassword = bin2hex(random_bytes(12));
                            $gUser = $this->upsertLoginAccount(
                                $guardian,
                                'guardian',
                                'Orang Tua / Wali',
                                ['password' => $temporaryPassword, 'username' => $gFallback, 'email' => $guardian->email],
                                $guardian->school_id,
                                $guardian->whatsapp_number ?: $guardian->phone,
                                $gFallback
                            );
                            $createdGuardians++;
                            $credentials[] = [
                                'role' => 'orang_tua',
                                'nis' => $student->nis,
                                'name' => $guardian->full_name,
                                'username' => $gUser->username,
                                'default_password' => $temporaryPassword,
                            ];
                        }
                    }
                }
            }

            $this->logAudit(
                $request->user()?->id,
                'student.batch_accounts_provisioned',
                'Student',
                null,
                null,
                [
                    'created_students' => $createdStudents,
                    'created_guardians' => $createdGuardians,
                    'skipped_existing' => $skipped,
                ],
                $request
            );
        });

        return [
            'created_students' => $createdStudents,
            'created_guardians' => $createdGuardians,
            'skipped_existing' => $skipped,
            'credentials' => $credentials,
        ];
    }

    /**
     * BE-MST-02: Export students to CSV stream with filters and privacy protection.
     */
    public function exportStudents(Request $request): StreamedResponse
    {
        $query = Student::with(['classes' => function ($q) {
            $q->whereNull('class_students.left_at');
        }]);

        $this->applyDataScoping($query, $request->user());
        $this->applyStudentFiltersAndSort($query, $request);

        $totalExported = $query->count();

        // Audit log export action
        $this->logAudit(
            $request->user()?->id,
            'student.exported',
            'Student',
            null,
            null,
            [
                'total' => $totalExported,
                'filters' => $request->only([
                    'status', 'class_id', 'q', 'gender', 'birth_month', 'birth_year',
                    'entry_year', 'religion', 'program_type', 'living_with',
                    'region_scope', 'city', 'district', 'village', 'sort_by', 'sort_dir',
                ]),
            ],
            $request
        );

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="data-siswa-dapodik-'.now()->format('Ymd_His').'.csv"',
        ];

        return response()->stream(function () use ($query) {
            $output = fopen('php://output', 'w');

            // Add UTF-8 BOM for Excel compatibility
            fprintf($output, chr(0xEF).chr(0xBB).chr(0xBF));

            // Write Dapodik-ready header
            fputcsv($output, [
                'NIS',
                'NISN',
                'Nama Lengkap',
                'Jenis Kelamin',
                'Tempat Lahir',
                'Tanggal Lahir',
                'Bulan Lahir',
                'Agama',
                'Kewarganegaraan',
                'Program',
                'Anak Ke',
                'Jumlah Saudara',
                'Tinggal Bersama',
                'No. WA / HP',
                'Email',
                'Alamat Domisili',
                'RT/RW Domisili',
                'Kelurahan/Desa Domisili',
                'Kecamatan Domisili',
                'Kota/Kabupaten Domisili',
                'Provinsi Domisili',
                'Kode Pos Domisili',
                'Alamat KTP/KK',
                'Kota/Kabupaten KTP/KK',
                'Sekolah Asal',
                'NPSN Sekolah Asal',
                'Tahun Lulus',
                'No. Ijazah',
                'No. SKHUN',
                'Status',
                'Kelas Saat Ini',
                'Tanggal Masuk',
            ]);

            $query->chunk(200, function ($students) use ($output) {
                foreach ($students as $student) {
                    $activeClass = $student->classes->first()?->name ?? '-';

                    fputcsv($output, [
                        $student->nis,
                        $student->nisn,
                        $student->full_name,
                        $student->gender,
                        $student->birth_place,
                        $student->birth_date?->format('Y-m-d'),
                        $student->birth_date?->translatedFormat('F') ?? '-',
                        $student->religion ?? '-',
                        $student->nationality ?? 'WNI',
                        $student->program_type ?? 'reguler',
                        $student->child_order ?? '-',
                        $student->siblings_count ?? '-',
                        $student->living_with ?? '-',
                        $student->whatsapp_number ?: ($student->phone ?? '-'),
                        $student->email ?? '-',
                        $student->address ?? '-',
                        $student->rt_rw ?? '-',
                        $student->village ?? '-',
                        $student->district ?? '-',
                        $student->city ?? '-',
                        $student->province ?? '-',
                        $student->postal_code ?? '-',
                        $student->ktp_address ?? '-',
                        $student->ktp_city ?? '-',
                        $student->origin_school_name ?? '-',
                        $student->origin_school_npsn ?? '-',
                        $student->graduation_year ?? '-',
                        $student->ijazah_number ?? '-',
                        $student->skhun_number ?? '-',
                        $student->status,
                        $activeClass,
                        $student->entry_date?->format('Y-m-d'),
                    ]);
                }
            });

            fclose($output);
        }, 200, $headers);
    }

    /**
     * Apply data scoping based on user roles and relationships.
     */
    protected function applyDataScoping($query, ?User $user): void
    {
        $school = $this->schoolScope($user);
        if ($school !== null) {
            $query->where('students.school_id', $school);
        }

        if ($user->hasRole('super_admin') || $user->hasPermission('master.student.read')) {
            return;
        }

        // Student only sees self
        if ($user->hasRole('student')) {
            $query->where('user_id', $user->id);

            return;
        }

        // Guardian only sees their children
        if ($user->hasRole('guardian')) {
            $query->whereHas('guardians', function ($g) use ($user) {
                $g->where('guardians.user_id', $user->id)->where('guardians.school_id', $user->school_id);
            });

            return;
        }

        // Homeroom teacher sees their class students
        if ($user->hasRole(['homeroom', 'homeroom_teacher', 'teacher'])) {
            $query->whereHas('classes', function ($c) use ($user) {
                $c->whereHas('homeroomTeacher', function ($ht) use ($user) {
                    $ht->where('user_id', $user->id);
                })->whereNull('class_students.left_at');
            });

            return;
        }

        // Deny-by-default for other roles without permissions
        $query->whereRaw('1 = 0');
    }

    /**
     * Verify individual student access (IDOR protection).
     */
    protected function verifyStudentAccess(Student $student, User $user): void
    {
        $this->checkSchoolAccess($user, $student->school_id);
        if ($user->hasRole('super_admin') || $user->hasPermission('master.student.read')) {
            return;
        }

        if ($student->user_id === $user->id) {
            return;
        }

        if ($user->hasRole('guardian')) {
            $isLinked = DB::table('student_guardians')
                ->join('guardians', 'guardians.id', '=', 'student_guardians.guardian_id')
                ->whereNull('guardians.deleted_at')
                ->where('guardians.school_id', $user->school_id)
                ->where('guardians.user_id', $user->id)
                ->where('student_guardians.student_id', $student->id)
                ->exists();

            if ($isLinked) {
                return;
            }
        }

        if ($user->hasRole(['homeroom', 'homeroom_teacher', 'teacher'])) {
            $isHomeroom = DB::table('class_students')
                ->join('classes', 'classes.id', '=', 'class_students.class_id')
                ->join('teachers', 'teachers.id', '=', 'classes.homeroom_teacher_id')
                ->whereNull('teachers.deleted_at')
                ->whereNull('classes.deleted_at')
                ->where('classes.school_id', $user->school_id)
                ->where('teachers.school_id', $user->school_id)
                ->where('teachers.user_id', $user->id)
                ->where('class_students.student_id', $student->id)
                ->whereNull('class_students.left_at')
                ->exists();

            if ($isHomeroom) {
                return;
            }
        }

        throw new HttpException(403, 'Anda tidak memiliki hak akses untuk melihat data siswa ini.', null, [], 403);
    }

    /**
     * Verifikasi akses khusus unduh PDF resmi Buku Induk (Admin/Kepsek/Wali Kelas perwaliannya).
     */
    public function verifyBukuIndukPdfAccess(Student $student, User $user): void
    {
        $this->checkSchoolAccess($user, $student->school_id);
        if ($user->hasRole(['super_admin', 'admin_tu', 'principal']) || $user->hasPermission('master.student.read')) {
            return;
        }

        if ($user->hasRole(['homeroom', 'homeroom_teacher'])) {
            $isHomeroom = DB::table('class_students')
                ->join('classes', 'classes.id', '=', 'class_students.class_id')
                ->join('teachers', 'teachers.id', '=', 'classes.homeroom_teacher_id')
                ->whereNull('teachers.deleted_at')
                ->whereNull('classes.deleted_at')
                ->where('classes.school_id', $user->school_id)
                ->where('teachers.school_id', $user->school_id)
                ->where('teachers.user_id', $user->id)
                ->where('class_students.student_id', $student->id)
                ->whereNull('class_students.left_at')
                ->exists();

            if ($isHomeroom) {
                return;
            }
        }

        throw new HttpException(403, 'Hanya Admin TU, Kepala Sekolah, atau Wali Kelas perwaliannya yang dapat mencetak Buku Induk PDF.', null, [], 403);
    }

    /**
     * Unduh / tampilkan dokumen induk siswa (KK, Akta, Ijazah, Rapor, KTP Orang Tua, Bukti Bayar).
     */
    public function downloadStudentDocument(string $studentId, string $documentId, Request $request): BinaryFileResponse
    {
        $student = Student::findOrFail($studentId);
        $this->verifyStudentAccess($student, $request->user());

        $doc = StudentDocument::with('file')
            ->where('student_id', $student->id)
            ->findOrFail($documentId);

        $file = $doc->file;
        if (! $file || empty($file->object_key)) {
            throw new HttpException(404, 'Berkas dokumen siswa tidak ditemukan');
        }

        $candidateDisks = array_values(array_unique(array_filter([
            in_array($file->bucket, ['local', 'private', 'public'], true) ? $file->bucket : null,
            'local',
            'private',
            'public',
        ])));

        foreach ($candidateDisks as $disk) {
            if (Storage::disk($disk)->exists($file->object_key)) {
                $fullPath = Storage::disk($disk)->path($file->object_key);

                return response()->file($fullPath, [
                    'Content-Type' => $file->mime_type ?: 'application/octet-stream',
                    'Content-Disposition' => 'inline; filename="'.basename((string) $file->object_key).'"',
                ]);
            }
        }

        throw new HttpException(404, 'Berkas fisik dokumen tidak ditemukan di penyimpanan');
    }

    /**
     * Helper to write an audit log entry.
     */
    protected function logAudit(
        ?string $actorId,
        string $action,
        string $entity,
        ?string $entityId,
        ?array $oldValue,
        ?array $newValue,
        Request $request
    ): void {
        try {
            AuditLog::create([
                'school_id' => $request->user()?->school_id,
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => StudentAudit::redact($oldValue),
                'new_value' => StudentAudit::redact($newValue),
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
