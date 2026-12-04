<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Student;
use App\Models\StudentDocument;
use App\Models\StudentStatusHistory;
use App\Models\User;
use App\Services\Concerns\ProvisionsLoginAccount;
use App\Support\PaginationHelper;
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
    use ProvisionsLoginAccount;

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
            } else {
                $query->where('status', $status);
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

        // Search q (nis, nisn, full_name, origin_school_name, city, district)
        if ($q !== '') {
            $lowerQ = '%'.strtolower($q).'%';
            $query->where(function ($sub) use ($q, $lowerQ) {
                $sub->where('nis', 'like', "%{$q}%")
                    ->orWhere('nisn', 'like', "%{$q}%")
                    ->orWhereRaw('LOWER(full_name) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(origin_school_name, \'\')) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(city, \'\')) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(district, \'\')) LIKE ?', [$lowerQ]);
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
            case 'nis':
            case 'nisn':
            case 'gender':
            case 'birth_date':
            case 'religion':
            case 'program_type':
            case 'entry_date':
            case 'origin_school_name':
                $query->orderBy($sortBy, $sortDir)->orderBy('full_name', 'asc');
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
            'guardians.user',
            'documents.file',
            'statusHistory' => function ($q) {
                $q->orderBy('effective_date', 'desc')->orderBy('created_at', 'desc');
            },
        ])->findOrFail($id);

        if ($request->user()) {
            $this->verifyStudentAccess($student, $request->user());
        }

        return $student;
    }

    /**
     * BE-MST-02: Create new student with initial status history and encrypted NIK.
     */
    public function createStudent(array $data, Request $request): Student
    {
        return DB::transaction(function () use ($data, $request) {
            $status = $data['status'] ?? 'aktif';

            $payload = [
                'school_id' => $data['school_id'] ?? $request->user()?->school_id,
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
                'head_circumference_cm', 'paud_formal', 'paud_nonformal',
                'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code',
                'ktp_address', 'ktp_rt_rw', 'ktp_dusun', 'ktp_village', 'ktp_district',
                'ktp_city', 'ktp_province', 'ktp_postal_code',
                'origin_school_name', 'origin_school_npsn', 'origin_school_address',
                'sd_district', 'sd_city', 'sd_province', 'sd_study_duration_years',
                'transfer_from_school', 'transfer_from_npsn', 'transfer_from_district',
                'transfer_from_city', 'transfer_from_province', 'transfer_reason',
                'admission_type', 'admission_grade_level',
                'hobby', 'aspiration', 'arts_interest', 'sports_interest',
                'organization_interest', 'important_notes',
                'graduation_year', 'ijazah_number', 'ijazah_date', 'skhun_number',
            ];

            foreach ($optionalFields as $field) {
                if (array_key_exists($field, $data)) {
                    $payload[$field] = $data[$field];
                }
            }

            $student = Student::create($payload);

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
                $this->maskSensitiveData($student->toArray()),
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
            $student = Student::with('user')->findOrFail($id);
            $schoolId = $student->school_id ?? $request->user()?->school_id;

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
            $oldValue = $this->maskSensitiveData($student->toArray());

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
                'head_circumference_cm', 'paud_formal', 'paud_nonformal',
                'rt_rw', 'dusun', 'village', 'district', 'city', 'province', 'postal_code',
                'ktp_address', 'ktp_rt_rw', 'ktp_dusun', 'ktp_village', 'ktp_district',
                'ktp_city', 'ktp_province', 'ktp_postal_code',
                'origin_school_name', 'origin_school_npsn', 'origin_school_address',
                'sd_district', 'sd_city', 'sd_province', 'sd_study_duration_years',
                'transfer_from_school', 'transfer_from_npsn', 'transfer_from_district',
                'transfer_from_city', 'transfer_from_province', 'transfer_reason',
                'admission_type', 'admission_grade_level',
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

            $student->save();

            $this->logAudit(
                $request->user()?->id,
                'student.updated',
                'Student',
                $student->id,
                $oldValue,
                $this->maskSensitiveData($student->toArray()),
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

        if ($request->user()) {
            $this->verifyStudentAccess($student, $request->user());
        }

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
        $oldValue = $this->maskSensitiveData($student->toArray());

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
     */
    public function importStudents(UploadedFile $file, Request $request): array
    {
        $path = $file->getRealPath();
        $handle = fopen($path, 'r');
        if (! $handle) {
            throw new HttpException(400, 'Berkas tidak dapat dibaca.', null, [], 400);
        }

        // Detect delimiter
        $firstLine = fgets($handle);
        $delimiter = str_contains($firstLine, ';') ? ';' : ',';
        rewind($handle);

        $header = fgetcsv($handle, 0, $delimiter);
        if (! $header) {
            fclose($handle);
            throw new HttpException(400, 'Berkas CSV kosong atau tidak memiliki baris header.', null, [], 400);
        }

        // Normalize header keys: trim, lowercase, remove quotes
        $headerMap = [];
        foreach ($header as $idx => $col) {
            $colName = strtolower(trim($col, " \t\n\r\0\x0B\"'"));
            $headerMap[$colName] = $idx;
        }

        $requiredHeaders = ['nis', 'nisn', 'nik', 'full_name', 'gender', 'birth_place', 'birth_date', 'entry_date'];
        foreach ($requiredHeaders as $req) {
            if (! isset($headerMap[$req])) {
                fclose($handle);
                throw new HttpException(400, "Format kolom CSV tidak sesuai: kolom '{$req}' wajib ada di header.", null, [], 400);
            }
        }

        $rowNumber = 1; // header is row 1
        $errors = [];
        $recordsToInsert = [];
        $seenNis = [];
        $seenNisn = [];

        // Preload existing NIS and NISN
        $existingNis = Student::pluck('nis')->flip()->toArray();
        $existingNisn = Student::pluck('nisn')->flip()->toArray();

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

            // 1. NIS validation
            if (empty($rowData['nis'])) {
                $rowErrors[] = 'NIS wajib diisi';
            } elseif (isset($existingNis[$rowData['nis']]) || isset($seenNis[$rowData['nis']])) {
                $rowErrors[] = "NIS '{$rowData['nis']}' sudah terdaftar";
            } else {
                $seenNis[$rowData['nis']] = true;
            }

            // 2. NISN validation
            if (empty($rowData['nisn'])) {
                $rowErrors[] = 'NISN wajib diisi';
            } elseif (isset($existingNisn[$rowData['nisn']]) || isset($seenNisn[$rowData['nisn']])) {
                $rowErrors[] = "NISN '{$rowData['nisn']}' sudah terdaftar";
            } else {
                $seenNisn[$rowData['nisn']] = true;
            }

            // 3. NIK validation
            if (empty($rowData['nik'])) {
                $rowErrors[] = 'NIK wajib diisi';
            } elseif (! preg_match('/^[0-9]{16}$/', $rowData['nik'])) {
                $rowErrors[] = 'NIK harus 16 digit angka';
            }

            // 4. Nama lengkap
            if (empty($rowData['full_name'])) {
                $rowErrors[] = 'Nama lengkap wajib diisi';
            }

            // 5. Gender
            $gender = strtoupper($rowData['gender']);
            if (! in_array($gender, ['L', 'P'], true)) {
                $rowErrors[] = 'Jenis kelamin harus L atau P';
            }

            // 6. Tanggal lahir
            if (empty($rowData['birth_date']) || ! strtotime($rowData['birth_date'])) {
                $rowErrors[] = 'Format tanggal lahir tidak valid (gunakan YYYY-MM-DD)';
            }

            // 7. Tempat lahir
            if (empty($rowData['birth_place'])) {
                $rowErrors[] = 'Tempat lahir wajib diisi';
            }

            // 8. Tanggal masuk
            if (empty($rowData['entry_date']) || ! strtotime($rowData['entry_date'])) {
                $rowErrors[] = 'Format tanggal masuk tidak valid (gunakan YYYY-MM-DD)';
            }

            if (! empty($rowErrors)) {
                $errors[] = [
                    'row' => $rowNumber,
                    'messages' => $rowErrors,
                ];
            } else {
                $recordsToInsert[] = [
                    'nis' => $rowData['nis'],
                    'nisn' => $rowData['nisn'],
                    'nik' => $rowData['nik'],
                    'full_name' => $rowData['full_name'],
                    'gender' => $gender,
                    'birth_place' => $rowData['birth_place'],
                    'birth_date' => $rowData['birth_date'],
                    'religion' => $rowData['religion'] ?? null,
                    'address' => $rowData['address'] ?? null,
                    'entry_date' => $rowData['entry_date'],
                    'status' => ! empty($rowData['status']) ? strtolower($rowData['status']) : 'aktif',
                ];
            }
        }

        fclose($handle);

        if (! empty($errors)) {
            return [
                'success' => false,
                'total' => count($recordsToInsert) + count($errors),
                'imported' => 0,
                'failed' => count($errors),
                'errors' => $errors,
            ];
        }

        // Commit all valid records
        DB::transaction(function () use ($recordsToInsert, $request) {
            foreach ($recordsToInsert as $item) {
                $student = Student::create([
                    'school_id' => $request->user()?->school_id,
                    'nis' => $item['nis'],
                    'nisn' => $item['nisn'],
                    'nik_enc' => $item['nik'],
                    'full_name' => $item['full_name'],
                    'gender' => $item['gender'],
                    'birth_place' => $item['birth_place'],
                    'birth_date' => $item['birth_date'],
                    'religion' => $item['religion'],
                    'address' => $item['address'],
                    'status' => $item['status'],
                    'entry_date' => $item['entry_date'],
                ]);

                StudentStatusHistory::create([
                    'student_id' => $student->id,
                    'status' => $item['status'],
                    'reason' => 'Import data siswa',
                    'effective_date' => $item['entry_date'],
                ]);
            }

            $this->logAudit(
                $request->user()?->id,
                'student.imported',
                'Student',
                null,
                null,
                ['count' => count($recordsToInsert)],
                $request
            );
        });

        return [
            'success' => true,
            'total' => count($recordsToInsert),
            'imported' => count($recordsToInsert),
            'failed' => 0,
            'errors' => [],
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
        if (! $user) {
            return;
        }

        // Super admin and master.student.read see all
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
                $g->where('guardians.user_id', $user->id);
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
        if ($user->hasRole('super_admin') || $user->hasPermission('master.student.read')) {
            return;
        }

        if ($student->user_id === $user->id) {
            return;
        }

        if ($user->hasRole('guardian')) {
            $isLinked = DB::table('student_guardians')
                ->join('guardians', 'guardians.id', '=', 'student_guardians.guardian_id')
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
        if ($user->hasRole(['super_admin', 'admin_tu', 'principal']) || $user->hasPermission('master.student.read')) {
            return;
        }

        if ($user->hasRole(['homeroom', 'homeroom_teacher'])) {
            $isHomeroom = DB::table('class_students')
                ->join('classes', 'classes.id', '=', 'class_students.class_id')
                ->join('teachers', 'teachers.id', '=', 'classes.homeroom_teacher_id')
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
        if ($request->user()) {
            $this->verifyStudentAccess($student, $request->user());
        }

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
     * Mask NIK for privacy compliance in audit logs.
     */
    protected function maskSensitiveData(array $data): array
    {
        if (isset($data['nik_enc'])) {
            $nik = (string) $data['nik_enc'];
            $data['nik_enc'] = strlen($nik) >= 8
                ? substr($nik, 0, 4).'********'.substr($nik, -4)
                : '********';
        }

        return $data;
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
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
