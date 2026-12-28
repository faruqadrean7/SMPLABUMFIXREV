<?php

namespace App\Services\Master;

use App\Models\AuditLog;
use App\Models\DapodikImport;
use App\Models\DapodikRecord;
use App\Models\Student;
use App\Models\StudentSourceSnapshot;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;
use ZipArchive;

class DapodikReconciliationService
{
    public const SYNCABLE_FIELDS = [
        'full_name',
        'gender',
        'nisn',
        'birth_place',
        'birth_date',
        'nik',
        'kk_number',
        'religion',
        'address',
        'rt_rw',
        'dusun',
        'village',
        'district',
        'postal_code',
        'phone',
        'email',
        'living_with',
        'transportation_mode',
        'origin_school_name',
        'akta_reg_no',
        'height_cm',
        'weight_kg',
        'head_circumference_cm',
        'child_order',
        'siblings_count',
        'distance_km',
    ];

    /**
     * Impor berkas ekspor Dapodik (CSV/XLSX) dan hitung rekonsiliasi otomatis terhadap Master Siswa.
     */
    public function importDapodik(UploadedFile $file, Request $request): DapodikImport
    {
        $user = $request->user();
        $schoolId = $user?->school_id;
        if ($schoolId === null && ! $user?->hasRole('super_admin')) {
            throw new HttpException(403, 'Akun operator belum memiliki sekolah penugasan.');
        }
        $ext = strtolower($file->getClientOriginalExtension());
        $rows = $ext === 'xlsx'
            ? $this->parseXlsx($file->getRealPath())
            : $this->parseCsv($file->getRealPath());

        if (count($rows) < 2) {
            throw new HttpException(422, 'Berkas Dapodik kosong atau tidak memiliki baris data.');
        }

        // Deteksi baris header (cari baris yang memiliki kolom Nama & NIPD/NISN)
        $headerRowIdx = null;
        $downloadedAt = null;
        foreach (array_slice($rows, 0, 15, true) as $idx => $r) {
            $joined = implode(' ', array_map('strval', $r));
            if (preg_match('/Tanggal Unduh:\s*(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}:\d{2})?)/i', $joined, $m)) {
                try {
                    $downloadedAt = Carbon::parse($m[1], 'Asia/Jakarta');
                } catch (\Throwable) {
                    $downloadedAt = null;
                }
            }

            $normalized = array_map(fn ($v) => strtolower(trim((string) $v)), $r);
            if (in_array('nama', $normalized, true) && (in_array('nipd', $normalized, true) || in_array('nisn', $normalized, true))) {
                $headerRowIdx = $idx;
                break;
            }
        }

        if ($headerRowIdx === null) {
            throw new HttpException(422, 'Header Dapodik tidak dikenali. Pastikan berkas memiliki kolom Nama dan NIPD/NISN.');
        }

        $header = $rows[$headerRowIdx];
        $colMap = $this->buildColumnMap($header);

        // Preload semua siswa pada school_id untuk pencocokan cepat tanpa N+1
        $studentsQuery = Student::with([
            'classes' => fn ($q) => $q->whereNull('class_students.left_at'),
        ]);
        if ($schoolId) {
            $studentsQuery->where('school_id', $schoolId);
        }
        $students = $studentsQuery->get();

        $byNipd = [];
        $byNisn = [];
        foreach ($students as $st) {
            if (! empty($st->nis)) {
                $byNipd[trim((string) $st->nis)] = $st;
            }
            if (! empty($st->nisn)) {
                $byNisn[ltrim(trim((string) $st->nisn), '0')] = $st;
            }
        }

        return DB::transaction(function () use ($rows, $headerRowIdx, $header, $colMap, $byNipd, $byNisn, $file, $schoolId, $user, $downloadedAt, $request, $students) {
            $import = DapodikImport::create([
                'school_id' => $schoolId,
                'academic_year_id' => $request->input('academic_year_id'),
                'uploaded_by' => $user?->id,
                'source_filename' => $file->getClientOriginalName(),
                'downloaded_at' => $downloadedAt,
            ]);

            $totalRows = 0;
            $matchedRows = 0;
            $discrepancyRows = 0;
            $unmatchedRows = 0;
            $identityConflictRows = 0;
            $fieldDiffCounts = [];
            $matchedStudentIds = [];

            foreach (array_slice($rows, $headerRowIdx + 1, null, true) as $rowIdx => $rawRow) {
                $mapped = $this->extractRow($rawRow, $colMap);
                if (empty($mapped['full_name']) && empty($mapped['nipd']) && empty($mapped['nisn'])) {
                    continue;
                }
                // Lewati subheader kosong (seperti baris 6 di ekspor Dapodik)
                if (strtolower($mapped['full_name']) === 'nama' || strtolower($mapped['nipd']) === 'nipd') {
                    continue;
                }

                $totalRows++;
                $student = null;
                $nipdStudent = ! empty($mapped['nipd']) ? ($byNipd[$mapped['nipd']] ?? null) : null;
                $nisnStudent = ! empty($mapped['nisn']) ? ($byNisn[ltrim($mapped['nisn'], '0')] ?? null) : null;
                $identityConflict = $nipdStudent && $nisnStudent && $nipdStudent->id !== $nisnStudent->id;
                if ($identityConflict) {
                    $identityConflictRows++;
                    $diffFields = [[
                        'field' => 'identity_conflict',
                        'label' => 'NIPD dan NISN menunjuk siswa berbeda',
                        'portal_value' => null,
                        'dapodik_value' => null,
                    ]];
                    $unmatchedRows++;
                } elseif ($nipdStudent) {
                    $student = $nipdStudent;
                } elseif ($nisnStudent) {
                    $student = $nisnStudent;
                }

                $diffFields = [];
                $reconcileStatus = 'unmatched';

                if ($student && ! $identityConflict) {
                    $matchedStudentIds[$student->id] = true;
                    $diffFields = $this->computeDiffs($student, $mapped);
                    if (empty($diffFields)) {
                        $reconcileStatus = 'matched';
                        $matchedRows++;
                    } else {
                        $reconcileStatus = 'diff';
                        $discrepancyRows++;
                        foreach ($diffFields as $df) {
                            $k = $df['field'];
                            $fieldDiffCounts[$k] = ($fieldDiffCounts[$k] ?? 0) + 1;
                        }
                    }
                } elseif (! $identityConflict) {
                    $unmatchedRows++;
                }

                $rawPayload = array_merge($mapped, [
                    '_source' => [
                        'sheet' => 'Dapodik',
                        'header' => array_values($header),
                        'values' => array_values($rawRow),
                        'column_count' => max(count($header), count($rawRow)),
                    ],
                ]);

                DapodikRecord::create([
                    'import_id' => $import->id,
                    'school_id' => $schoolId,
                    'row_number' => $rowIdx + 1,
                    'nipd' => $mapped['nipd'] ?: null,
                    'nisn' => $mapped['nisn'] ?: null,
                    'nik_enc' => $mapped['nik'] ?: null,
                    'kk_number_enc' => $mapped['kk_number'] ?: null,
                    'full_name' => $mapped['full_name'] ?: null,
                    'gender' => $mapped['gender'] ?: null,
                    'birth_place' => $mapped['birth_place'] ?: null,
                    'birth_date' => $mapped['birth_date'] ?: null,
                    'religion' => $mapped['religion'] ?: null,
                    'rombel_name' => $mapped['rombel_name'] ?: null,
                    'raw_payload_enc' => $rawPayload,
                    'matched_student_id' => $student?->id,
                    'reconcile_status' => $reconcileStatus,
                    'diff_fields' => $diffFields,
                ]);

                $this->captureSourceSnapshot(
                    $schoolId,
                    $student?->id,
                    $rowIdx + 1,
                    $header,
                    $rawRow,
                    $reconcileStatus === 'unmatched' ? ['Baris tidak dapat dicocokkan ke siswa aktif.'] : []
                );
            }

            $activeNotInDapodik = $students
                ->whereIn('status', ['aktif', 'active'])
                ->filter(fn (Student $s) => ! isset($matchedStudentIds[$s->id]))
                ->count();

            $import->update([
                'total_rows' => $totalRows,
                'matched_rows' => $matchedRows,
                'discrepancy_rows' => $discrepancyRows,
                'unmatched_rows' => $unmatchedRows,
                'summary' => [
                    'field_diff_counts' => $fieldDiffCounts,
                    'identity_conflict_rows' => $identityConflictRows,
                    'portal_active_missing_in_dapodik' => $activeNotInDapodik,
                ],
            ]);

            $this->logAudit($user, 'dapodik.imported', 'DapodikImport', $import->id, [
                'filename' => $file->getClientOriginalName(),
                'total_rows' => $totalRows,
                'matched_rows' => $matchedRows,
                'discrepancy_rows' => $discrepancyRows,
                'unmatched_rows' => $unmatchedRows,
            ], $request);

            return $import->fresh();
        });
    }

    /**
     * Daftar riwayat impor Dapodik berpaginasi.
     */
    public function listImports(Request $request)
    {
        $user = $request->user();
        $query = DapodikImport::with('uploader:id,username,email')
            ->orderByDesc('created_at');

        if ($user?->school_id && ! $user->hasRole('super_admin')) {
            $query->where('school_id', $user->school_id);
        }

        return $query->paginate(min(50, max(1, (int) $request->query('limit', 15))));
    }

    /**
     * Ringkasan & daftar rekonsiliasi untuk satu batch impor Dapodik.
     */
    public function getReconciliation(string $importId, Request $request): array
    {
        $user = $request->user();
        $import = DapodikImport::findOrFail($importId);
        if ($user?->school_id && ! $user->hasRole('super_admin') && $import->school_id !== $user->school_id) {
            throw new HttpException(403, 'Anda tidak memiliki akses ke batch impor Dapodik sekolah lain.');
        }

        $statusFilter = $request->query('status'); // matched | diff | unmatched
        $q = trim((string) $request->query('q', ''));
        $limit = min(100, max(1, (int) $request->query('limit', 25)));

        $recordsQuery = DapodikRecord::with(['matchedStudent.classes' => fn ($c) => $c->whereNull('class_students.left_at')])
            ->where('import_id', $import->id)
            ->orderBy('row_number');

        if (in_array($statusFilter, ['matched', 'diff', 'unmatched'], true)) {
            $recordsQuery->where('reconcile_status', $statusFilter);
        }

        if ($q !== '') {
            $lowerQ = '%'.strtolower($q).'%';
            $recordsQuery->where(function ($sub) use ($q, $lowerQ) {
                $sub->where('nipd', 'like', "%{$q}%")
                    ->orWhere('nisn', 'like', "%{$q}%")
                    ->orWhereRaw('LOWER(full_name) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(rombel_name, \'\')) LIKE ?', [$lowerQ]);
            });
        }

        $paginated = $recordsQuery->paginate($limit);

        // Siswa aktif portal yang belum ditemukan di batch Dapodik ini
        $matchedIds = DapodikRecord::where('import_id', $import->id)
            ->whereNotNull('matched_student_id')
            ->pluck('matched_student_id')
            ->all();

        $portalOnlyStudents = Student::with(['classes' => fn ($c) => $c->whereNull('class_students.left_at')])
            ->when($import->school_id, fn ($sq) => $sq->where('school_id', $import->school_id))
            ->whereIn('status', ['aktif', 'active'])
            ->when(! empty($matchedIds), fn ($sq) => $sq->whereNotIn('id', $matchedIds))
            ->limit(100)
            ->get()
            ->map(fn (Student $s) => [
                'id' => $s->id,
                'nis' => $s->nis,
                'nisn' => $s->nisn,
                'full_name' => $s->full_name,
                'class_name' => $s->classes->first()?->name,
            ])->values()->all();

        $records = collect($paginated->items())->map(fn (DapodikRecord $r) => [
            'id' => $r->id,
            'row_number' => $r->row_number,
            'nipd' => $r->nipd,
            'nisn' => $r->nisn,
            'full_name' => $r->full_name,
            'gender' => $r->gender,
            'birth_place' => $r->birth_place,
            'birth_date' => $r->birth_date?->format('Y-m-d'),
            'religion' => $r->religion,
            'rombel_name' => $r->rombel_name,
            'reconcile_status' => $r->reconcile_status,
            'diff_fields' => $r->diff_fields ?? [],
            'resolved_at' => $r->resolved_at?->toIso8601String(),
            'matched_student' => $r->matchedStudent ? [
                'id' => $r->matchedStudent->id,
                'nis' => $r->matchedStudent->nis,
                'full_name' => $r->matchedStudent->full_name,
                'class_name' => $r->matchedStudent->classes->first()?->name,
                'status' => $r->matchedStudent->status,
            ] : null,
        ])->values()->all();

        return [
            'import' => $import,
            'records' => $records,
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'last_page' => $paginated->lastPage(),
            ],
            'portal_only_students' => $portalOnlyStudents,
        ];
    }

    /**
     * Komparasi detail per siswa ala tab Compare_Data (Portal Buku Induk vs Dapodik).
     */
    public function compareStudent(string $studentId, ?string $importId, Request $request): array
    {
        $student = Student::with([
            'classes' => fn ($q) => $q->whereNull('class_students.left_at'),
            'guardians',
        ])->findOrFail($studentId);

        $user = $request->user();
        if ($user?->school_id && ! $user->hasRole('super_admin') && $student->school_id !== $user->school_id) {
            throw new HttpException(403, 'Akses lintas sekolah ditolak.');
        }

        if (! $importId) {
            $importId = DapodikImport::when($student->school_id, fn ($q) => $q->where('school_id', $student->school_id))
                ->orderByDesc('created_at')
                ->value('id');
        }

        $record = null;
        if ($importId) {
            $record = DapodikRecord::where('import_id', $importId)
                ->where('school_id', $student->school_id)
                ->where(function ($q) use ($student) {
                    $q->where('matched_student_id', $student->id)
                        ->orWhere('nipd', $student->nis);
                })
                ->first();
        }

        $dapPayload = $record?->raw_payload_enc ?? [];
        $activeClass = $student->classes->first()?->name;
        $comparisons = $this->buildDetailedComparisonRows($student, $activeClass, $dapPayload, (bool) $record);

        $counts = [
            'sesuai' => collect($comparisons)->where('status', 'SESUAI')->count(),
            'berbeda' => collect($comparisons)->where('status', 'BERBEDA')->count(),
            'tidak_ditemukan' => collect($comparisons)->where('status', 'TIDAK DITEMUKAN')->count(),
        ];

        $this->logAudit($user, 'dapodik.compared', 'Student', $student->id, [
            'import_id' => $importId,
            'counts' => $counts,
        ], $request);

        return [
            'student' => [
                'id' => $student->id,
                'nis' => $student->nis,
                'nisn' => $student->nisn,
                'full_name' => $student->full_name,
                'class_name' => $activeClass,
            ],
            'import_id' => $importId,
            'dapodik_record_id' => $record?->id,
            'dapodik_found' => (bool) $record,
            'summary' => $counts,
            'rows' => $comparisons,
        ];
    }

    /**
     * Terapkan field terpilih dari Dapodik ke profil siswa di Portal (dengan AuditLog).
     */
    public function syncFromDapodik(string $studentId, array $fields, ?string $importId, string $reason, Request $request): Student
    {
        $validFields = array_values(array_intersect($fields, self::SYNCABLE_FIELDS));
        if (empty($validFields)) {
            throw new HttpException(422, 'Pilih minimal satu field valid untuk disinkronkan.');
        }

        $user = $request->user();

        return DB::transaction(function () use ($studentId, $validFields, $importId, $reason, $user, $request) {
            $student = Student::findOrFail($studentId);
            if ($user?->school_id && ! $user->hasRole('super_admin') && $student->school_id !== $user->school_id) {
                throw new HttpException(403, 'Akses lintas sekolah ditolak.');
            }

            $record = DapodikRecord::query()
                ->when($importId, fn ($q) => $q->where('import_id', $importId))
                ->where('school_id', $student->school_id)
                ->where(function ($q) use ($student) {
                    $q->where('matched_student_id', $student->id)
                        ->orWhere('nipd', $student->nis);
                })
                ->orderByDesc('created_at')
                ->first();

            if (! $record) {
                throw new HttpException(404, 'Data Dapodik untuk siswa ini tidak ditemukan.');
            }

            $dap = $record->raw_payload_enc ?? [];
            $applied = $this->applyDapodikFieldsToStudent($student, $dap, $validFields);
            $student->save();

            // Hitung ulang diff pada record Dapodik
            $remainingDiffs = $this->computeDiffs($student->fresh(['classes' => fn ($q) => $q->whereNull('class_students.left_at')]), $dap);
            $record->update([
                'matched_student_id' => $student->id,
                'diff_fields' => $remainingDiffs,
                'reconcile_status' => empty($remainingDiffs) ? 'matched' : 'diff',
                'resolved_at' => now(),
                'resolved_by' => $user?->id,
            ]);

            $this->logAudit($user, 'dapodik.synced', 'Student', $student->id, [
                'import_id' => $record->import_id,
                'applied_fields' => $applied,
                'reason' => $reason,
            ], $request);

            return $student->fresh();
        });
    }

    /**
     * Sinkronisasi massal field terpilih (contoh: nik, nisn, birth_date) untuk seluruh siswa cocok pada satu batch impor.
     */
    public function syncBulkFromDapodik(string $importId, array $fields, string $reason, Request $request): array
    {
        $validFields = array_values(array_intersect($fields, self::SYNCABLE_FIELDS));
        if (empty($validFields)) {
            throw new HttpException(422, 'Pilih minimal satu field valid untuk disinkronkan.');
        }

        $user = $request->user();
        $import = DapodikImport::findOrFail($importId);
        if ($user?->school_id && ! $user->hasRole('super_admin') && $import->school_id !== $user->school_id) {
            throw new HttpException(403, 'Akses lintas sekolah ditolak.');
        }

        $updatedCount = 0;

        DB::transaction(function () use ($import, $validFields, &$updatedCount) {
            $records = DapodikRecord::with('matchedStudent')
                ->where('import_id', $import->id)
                ->where('school_id', $import->school_id)
                ->where('reconcile_status', 'diff')
                ->whereHas('matchedStudent', fn ($q) => $q->where('school_id', $import->school_id))
                ->get();

            foreach ($records as $record) {
                $student = $record->matchedStudent;
                if (! $student) {
                    continue;
                }
                $dap = $record->raw_payload_enc ?? [];
                $applied = $this->applyDapodikFieldsToStudent($student, $dap, $validFields);
                if (! empty($applied)) {
                    $student->save();
                    $updatedCount++;
                }

                $remainingDiffs = $this->computeDiffs($student->fresh(['classes' => fn ($q) => $q->whereNull('class_students.left_at')]), $dap);
                $record->update([
                    'diff_fields' => $remainingDiffs,
                    'reconcile_status' => empty($remainingDiffs) ? 'matched' : 'diff',
                    'resolved_at' => now(),
                ]);
            }

            $import->update([
                'matched_rows' => DapodikRecord::where('import_id', $import->id)->where('reconcile_status', 'matched')->count(),
                'discrepancy_rows' => DapodikRecord::where('import_id', $import->id)->where('reconcile_status', 'diff')->count(),
            ]);
        });

        $this->logAudit($user, 'dapodik.bulk_synced', 'DapodikImport', $import->id, [
            'fields' => $validFields,
            'updated_students' => $updatedCount,
            'reason' => $reason,
        ], $request);

        return [
            'import_id' => $import->id,
            'updated_students' => $updatedCount,
            'fields' => $validFields,
        ];
    }

    protected function applyDapodikFieldsToStudent(Student $student, array $dap, array $fields): array
    {
        $applied = [];
        foreach ($fields as $field) {
            $val = $dap[$field] ?? null;
            if ($val === null || $val === '') {
                continue;
            }
            if ($field === 'nik') {
                if (preg_match('/^[0-9]{16}$/', (string) $val)) {
                    $student->nik_enc = (string) $val;
                    $applied[] = 'nik';
                }
            } elseif ($field === 'kk_number') {
                $student->kk_number_enc = (string) $val;
                $applied[] = 'kk_number';
            } elseif ($field === 'religion') {
                $student->religion = $this->normalizeReligionLabel((string) $val);
                $applied[] = 'religion';
            } else {
                $student->{$field} = $val;
                $applied[] = $field;
            }
        }

        return $applied;
    }

    protected function computeDiffs(Student $student, array $dap): array
    {
        $diffs = [];
        $activeClass = $student->classes->first()?->name;

        $checks = [
            ['field' => 'full_name', 'label' => 'Nama Lengkap', 'portal' => $student->full_name, 'dapodik' => $dap['full_name'] ?? null, 'norm' => 'text'],
            ['field' => 'gender', 'label' => 'Jenis Kelamin', 'portal' => $student->gender, 'dapodik' => $dap['gender'] ?? null, 'norm' => 'upper'],
            ['field' => 'nisn', 'label' => 'NISN', 'portal' => $student->nisn, 'dapodik' => $dap['nisn'] ?? null, 'norm' => 'id'],
            ['field' => 'birth_place', 'label' => 'Tempat Lahir', 'portal' => $student->birth_place, 'dapodik' => $dap['birth_place'] ?? null, 'norm' => 'text'],
            ['field' => 'birth_date', 'label' => 'Tanggal Lahir', 'portal' => $student->birth_date?->format('Y-m-d'), 'dapodik' => $dap['birth_date'] ?? null, 'norm' => 'exact'],
            ['field' => 'nik', 'label' => 'NIK', 'portal' => $student->nik_enc, 'dapodik' => $dap['nik'] ?? null, 'norm' => 'nik'],
            ['field' => 'religion', 'label' => 'Agama', 'portal' => $student->religion, 'dapodik' => $dap['religion'] ?? null, 'norm' => 'religion'],
            ['field' => 'rombel', 'label' => 'Rombel', 'portal' => $activeClass, 'dapodik' => $dap['rombel_name'] ?? null, 'norm' => 'rombel'],
        ];

        foreach ($checks as $chk) {
            $p = (string) ($chk['portal'] ?? '');
            $d = (string) ($chk['dapodik'] ?? '');
            if ($p === '' && $d === '') {
                continue;
            }
            if (! $this->valuesEquivalent($p, $d, $chk['norm'])) {
                $diffs[] = [
                    'field' => $chk['field'],
                    'label' => $chk['label'],
                    'portal_value' => $chk['field'] === 'nik' ? $this->maskNik($p) : $p,
                    'dapodik_value' => $chk['field'] === 'nik' ? $this->maskNik($d) : $d,
                ];
            }
        }

        return $diffs;
    }

    protected function buildDetailedComparisonRows(Student $student, ?string $activeClass, array $dap, bool $found): array
    {
        $rows = [
            ['key' => 'nis', 'label' => 'No. Induk Siswa (NIPD/NIS)', 'portal' => $student->nis, 'dapodik' => $dap['nipd'] ?? null, 'norm' => 'id'],
            ['key' => 'full_name', 'label' => 'Nama Lengkap', 'portal' => $student->full_name, 'dapodik' => $dap['full_name'] ?? null, 'norm' => 'text'],
            ['key' => 'gender', 'label' => 'Jenis Kelamin', 'portal' => $student->gender, 'dapodik' => $dap['gender'] ?? null, 'norm' => 'upper'],
            ['key' => 'nisn', 'label' => 'NISN', 'portal' => $student->nisn, 'dapodik' => $dap['nisn'] ?? null, 'norm' => 'id'],
            ['key' => 'birth_place', 'label' => 'Tempat Lahir', 'portal' => $student->birth_place, 'dapodik' => $dap['birth_place'] ?? null, 'norm' => 'text'],
            ['key' => 'birth_date', 'label' => 'Tanggal Lahir', 'portal' => $student->birth_date?->format('Y-m-d'), 'dapodik' => $dap['birth_date'] ?? null, 'norm' => 'exact'],
            ['key' => 'nik', 'label' => 'NIK', 'portal' => $this->maskNik((string) $student->nik_enc), 'dapodik' => $this->maskNik((string) ($dap['nik'] ?? '')), 'raw_match' => $this->valuesEquivalent((string) $student->nik_enc, (string) ($dap['nik'] ?? ''), 'nik'), 'norm' => 'precomputed'],
            ['key' => 'kk_number', 'label' => 'Nomor Kartu Keluarga', 'portal' => $this->maskNik((string) $student->kk_number_enc), 'dapodik' => $this->maskNik((string) ($dap['kk_number'] ?? '')), 'raw_match' => $this->valuesEquivalent((string) $student->kk_number_enc, (string) ($dap['kk_number'] ?? ''), 'id'), 'norm' => 'precomputed'],
            ['key' => 'akta_reg_no', 'label' => 'No. Reg. Akta Lahir', 'portal' => $student->akta_reg_no, 'dapodik' => $dap['akta_reg_no'] ?? null, 'norm' => 'text'],
            ['key' => 'religion', 'label' => 'Agama', 'portal' => $student->religion, 'dapodik' => $dap['religion'] ?? null, 'norm' => 'religion'],
            ['key' => 'address', 'label' => 'Alamat Domisili', 'portal' => $student->address, 'dapodik' => $dap['address'] ?? null, 'norm' => 'text'],
            ['key' => 'district', 'label' => 'Kecamatan', 'portal' => $student->district, 'dapodik' => $dap['district'] ?? null, 'norm' => 'text'],
            ['key' => 'postal_code', 'label' => 'Kode Pos', 'portal' => $student->postal_code, 'dapodik' => $dap['postal_code'] ?? null, 'norm' => 'id'],
            ['key' => 'living_with', 'label' => 'Tinggal Bersama', 'portal' => $student->living_with, 'dapodik' => $dap['living_with'] ?? null, 'norm' => 'text'],
            ['key' => 'transportation_mode', 'label' => 'Moda Transportasi', 'portal' => $student->transportation_mode, 'dapodik' => $dap['transportation_mode'] ?? null, 'norm' => 'text'],
            ['key' => 'phone', 'label' => 'No. HP / Telepon', 'portal' => $student->whatsapp_number ?: $student->phone, 'dapodik' => $dap['phone'] ?? null, 'norm' => 'phone'],
            ['key' => 'email', 'label' => 'Email', 'portal' => $student->email, 'dapodik' => $dap['email'] ?? null, 'norm' => 'upper'],
            ['key' => 'origin_school_name', 'label' => 'Sekolah Asal', 'portal' => $student->origin_school_name, 'dapodik' => $dap['origin_school_name'] ?? null, 'norm' => 'text'],
            ['key' => 'rombel', 'label' => 'Kelas / Rombel', 'portal' => $activeClass, 'dapodik' => $dap['rombel_name'] ?? null, 'norm' => 'rombel'],
        ];

        return array_map(function ($row) use ($found) {
            if (! $found) {
                $status = 'TIDAK DITEMUKAN';
            } elseif ($row['norm'] === 'precomputed') {
                $status = $row['raw_match'] ? 'SESUAI' : 'BERBEDA';
            } else {
                $status = $this->valuesEquivalent((string) ($row['portal'] ?? ''), (string) ($row['dapodik'] ?? ''), $row['norm'])
                    ? 'SESUAI'
                    : 'BERBEDA';
            }

            return [
                'key' => $row['key'],
                'label' => $row['label'],
                'portal_value' => $row['portal'] ?: '-',
                'dapodik_value' => $found ? ($row['dapodik'] ?: '-') : '-',
                'status' => $status,
            ];
        }, $rows);
    }

    protected function valuesEquivalent(string $a, string $b, string $mode): bool
    {
        $a = trim($a);
        $b = trim($b);
        if ($a === '' && $b === '') {
            return true;
        }

        return match ($mode) {
            'exact' => $a === $b,
            'upper' => strtoupper($a) === strtoupper($b),
            'text' => strtoupper(preg_replace('/\s+/', ' ', $a)) === strtoupper(preg_replace('/\s+/', ' ', $b)),
            'id' => ltrim($a, '0') === ltrim($b, '0') && ($a !== '' && $b !== ''),
            'nik' => preg_replace('/\D/', '', $a) === preg_replace('/\D/', '', $b) && strlen(preg_replace('/\D/', '', $a)) === 16,
            'phone' => substr(preg_replace('/\D/', '', $a), -9) === substr(preg_replace('/\D/', '', $b), -9) && $a !== '' && $b !== '',
            'religion' => strtoupper($this->normalizeReligionLabel($a)) === strtoupper($this->normalizeReligionLabel($b)),
            'rombel' => strtoupper(str_replace(['Kelas ', 'kelas ', ' '], '', $a)) === strtoupper(str_replace(['Kelas ', 'kelas ', ' '], '', $b)),
            default => $a === $b,
        };
    }

    public function normalizeReligionLabel(string $value): string
    {
        $v = strtolower(trim($value));

        return match (true) {
            str_contains($v, 'islam') => 'Islam',
            str_contains($v, 'krist') => 'Kristen',
            str_contains($v, 'kat') || str_contains($v, 'kath') => 'Katolik',
            str_contains($v, 'hindu') => 'Hindu',
            str_contains($v, 'bud') => 'Buddha',
            str_contains($v, 'kong') || str_contains($v, 'khong') => 'Khonghucu',
            default => trim($value),
        };
    }

    protected function buildColumnMap(array $header): array
    {
        $map = [];
        foreach ($header as $idx => $col) {
            $name = strtolower(trim(preg_replace('/\s+/', ' ', (string) $col)));
            if ($name !== '' && ! isset($map[$name])) {
                $map[$name] = $idx;
            }
        }

        return $map;
    }

    protected function extractRow(array $row, array $colMap): array
    {
        $get = function (array $candidates) use ($row, $colMap): string {
            foreach ($candidates as $c) {
                $k = strtolower($c);
                if (isset($colMap[$k])) {
                    return trim((string) ($row[$colMap[$k]] ?? ''));
                }
            }

            return '';
        };

        $rt = $get(['rt']);
        $rw = $get(['rw']);
        $rtRw = ($rt !== '' || $rw !== '') ? trim("{$rt}/{$rw}", '/') : '';

        return [
            'full_name' => $get(['nama']),
            'nipd' => $get(['nipd', 'nis']),
            'gender' => strtoupper($get(['jk', 'jenis kelamin'])),
            'nisn' => $get(['nisn']),
            'birth_place' => $get(['tempat lahir']),
            'birth_date' => $this->parseDateValue($get(['tanggal lahir'])),
            'nik' => preg_replace('/\D/', '', $get(['nik'])),
            'religion' => $get(['agama']),
            'address' => $get(['alamat']),
            'rt_rw' => $rtRw,
            'dusun' => $get(['dusun']),
            'village' => $get(['kelurahan', 'desa/kelurahan']),
            'district' => $get(['kecamatan']),
            'postal_code' => $get(['kode pos', 'kodepos']),
            'living_with' => $get(['jenis tinggal']),
            'transportation_mode' => $get(['alat transportasi']),
            'phone' => $get(['hp', 'telepon']),
            'email' => $get(['e-mail', 'email']),
            'skhun_number' => $get(['skhun']),
            'rombel_name' => $get(['rombel saat ini', 'rombel']),
            'ijazah_number' => $get(['no seri ijazah']),
            'akta_reg_no' => $get(['no registrasi akta lahir']),
            'origin_school_name' => $get(['sekolah asal']),
            'child_order' => is_numeric($get(['anak ke-berapa'])) ? (int) $get(['anak ke-berapa']) : null,
            'kk_number' => preg_replace('/\D/', '', $get(['no kk'])),
            'weight_kg' => is_numeric($get(['berat badan'])) ? (int) $get(['berat badan']) : null,
            'height_cm' => is_numeric($get(['tinggi badan'])) ? (int) $get(['tinggi badan']) : null,
            'head_circumference_cm' => is_numeric($get(['lingkar kepala'])) ? (int) $get(['lingkar kepala']) : null,
            'siblings_count' => is_numeric($get(['jml. saudara kandung', 'jumlah saudara kandung'])) ? (int) $get(['jml. saudara kandung', 'jumlah saudara kandung']) : null,
            'distance_km' => is_numeric($get(['jarak rumah ke sekolah (km)'])) ? (float) $get(['jarak rumah ke sekolah (km)']) : null,
        ];
    }

    protected function captureSourceSnapshot(
        ?string $schoolId,
        ?string $studentId,
        int $rowNumber,
        array $header,
        array $row,
        array $warnings = []
    ): void {
        $columnCount = max(count($header), count($row));
        $columns = [];
        for ($index = 0; $index < $columnCount; $index++) {
            $columns[] = [
                'index' => $index,
                'header' => (string) ($header[$index] ?? ''),
                'value' => (string) ($row[$index] ?? ''),
            ];
        }
        $headerHash = hash('sha256', json_encode(array_values($header), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $rowHash = hash('sha256', json_encode(array_column($columns, 'value'), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        StudentSourceSnapshot::where('source_type', 'dapodik')
            ->where('source_sheet', 'Dapodik')
            ->where('source_row_number', $rowNumber)
            ->where('row_hash', '!=', $rowHash)
            ->update(['is_current' => false]);

        StudentSourceSnapshot::updateOrCreate(
            [
                'source_type' => 'dapodik',
                'source_sheet' => 'Dapodik',
                'source_row_number' => $rowNumber,
                'row_hash' => $rowHash,
            ],
            [
                'school_id' => $schoolId,
                'student_id' => $studentId,
                'column_count' => $columnCount,
                'header_hash' => $headerHash,
                'payload_enc' => [
                    'columns' => $columns,
                    'header' => array_values($header),
                    'values' => array_values($row),
                ],
                'mapping_status' => $studentId ? 'mapped' : 'captured_only',
                'warnings' => $warnings,
                'is_current' => true,
            ]
        );
    }

    protected function parseDateValue(string $val): ?string
    {
        if ($val === '') {
            return null;
        }
        // Excel serial number (misal 41000)
        if (is_numeric($val) && (float) $val > 20000 && (float) $val < 70000) {
            return Carbon::create(1899, 12, 30)->addDays((int) round((float) $val))->format('Y-m-d');
        }
        try {
            return Carbon::parse($val)->format('Y-m-d');
        } catch (\Throwable) {
            return null;
        }
    }

    protected function parseCsv(string $path): array
    {
        $handle = fopen($path, 'r');
        if (! $handle) {
            return [];
        }
        $firstLine = fgets($handle);
        $delimiter = str_contains((string) $firstLine, ';') ? ';' : ',';
        rewind($handle);

        $rows = [];
        while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
            $rows[] = $row;
        }
        fclose($handle);

        return $rows;
    }

    protected function parseXlsx(string $path): array
    {
        if (! class_exists(ZipArchive::class)) {
            throw new HttpException(500, 'Ekstensi PHP ZipArchive tidak tersedia untuk membaca berkas XLSX.');
        }

        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            throw new HttpException(422, 'Berkas XLSX tidak valid atau rusak.');
        }

        $sharedStrings = [];
        $ssXml = $zip->getFromName('xl/sharedStrings.xml');
        if ($ssXml !== false) {
            $sx = @simplexml_load_string($ssXml);
            if ($sx !== false) {
                foreach ($sx->si as $si) {
                    if (isset($si->t)) {
                        $sharedStrings[] = (string) $si->t;
                    } else {
                        $text = '';
                        foreach ($si->r as $r) {
                            $text .= (string) ($r->t ?? '');
                        }
                        $sharedStrings[] = $text;
                    }
                }
            }
        }

        $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        if ($sheetXml === false) {
            throw new HttpException(422, 'Worksheet pertama tidak ditemukan pada berkas XLSX.');
        }

        $xml = @simplexml_load_string($sheetXml);
        if ($xml === false || ! isset($xml->sheetData->row)) {
            return [];
        }

        $rows = [];
        foreach ($xml->sheetData->row as $rowNode) {
            $rowData = [];
            foreach ($rowNode->c as $cell) {
                $ref = (string) ($cell['r'] ?? '');
                $colIdx = $this->colRefToIndex($ref);
                $type = (string) ($cell['t'] ?? '');
                $val = '';
                if ($type === 's') {
                    $ssIdx = (int) ($cell->v ?? 0);
                    $val = $sharedStrings[$ssIdx] ?? '';
                } elseif ($type === 'inlineStr') {
                    $val = (string) ($cell->is->t ?? '');
                } else {
                    $val = (string) ($cell->v ?? '');
                }
                while (count($rowData) < $colIdx) {
                    $rowData[] = '';
                }
                $rowData[$colIdx] = $val;
            }
            $rows[] = $rowData;
        }

        return $rows;
    }

    protected function colRefToIndex(string $ref): int
    {
        if (! preg_match('/^([A-Z]+)/', strtoupper($ref), $m)) {
            return 0;
        }
        $letters = $m[1];
        $idx = 0;
        for ($i = 0; $i < strlen($letters); $i++) {
            $idx = $idx * 26 + (ord($letters[$i]) - ord('A') + 1);
        }

        return max(0, $idx - 1);
    }

    protected function maskNik(string $nik): string
    {
        $clean = trim($nik);
        if ($clean === '') {
            return '-';
        }

        return strlen($clean) >= 8
            ? substr($clean, 0, 4).'********'.substr($clean, -4)
            : '********';
    }

    protected function logAudit(?User $actor, string $action, string $entity, ?string $entityId, array $newValue, Request $request): void
    {
        try {
            AuditLog::create([
                'actor_id' => $actor?->id,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
