<?php

namespace App\Services;

use App\Models\Applicant;
use App\Models\ApplicantStatusHistory;
use App\Models\AuditLog;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PPDBApplicationService
{
    /**
     * BE-PPDB-03: List applications.
     * Admin sees all with filters; applicant sees their own.
     */
    public function listApplications(Request $request): LengthAwarePaginator|Collection
    {
        /** @var User $user */
        $user = $request->user();
        $isAdmin = $user->hasPermission('ppdb.applicant.read');

        $query = Applicant::with(['wave', 'track.requirements', 'parents', 'reRegistration', 'uniforms.uniformItem', 'documents.file', 'convertedStudent.user', 'convertedStudent.guardians.user']);

        if (! $isAdmin) {
            // Applicant only sees their own applications
            return $query->where('user_id', $user->id)
                ->orderBy('created_at', 'desc')
                ->get();
        }

        if (! $user->hasRole('super_admin')) {
            if (empty($user->school_id)) {
                // Fail closed: akun admin tanpa tenant sekolah tidak boleh melihat pendaftar.
                return $query->whereRaw('1 = 0')->paginate(15);
            }
            $query->whereHas('wave', fn ($q) => $q->where('school_id', $user->school_id));
        }

        // Admin filters
        if ($request->filled('wave_id')) {
            $query->where('wave_id', $request->query('wave_id'));
        }

        if ($request->filled('wave_stage')) {
            $waveStage = trim((string) $request->query('wave_stage'));
            if (in_array(strtolower($waveStage), ['unassigned', '__unassigned__'], true)) {
                $query->whereNull('wave_stage');
            } else {
                $query->where('wave_stage', $waveStage);
            }
        }

        if ($request->filled('track_id')) {
            $query->where('track_id', $request->query('track_id'));
        }

        if ($request->filled('program_choice')) {
            $normalizedProgram = PPDBInitialFlowService::normalizeProgramChoice((string) $request->query('program_choice'));
            $query->where('program_choice', $normalizedProgram);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->query('search'));
            $query->where(function ($q) use ($search) {
                $q->where('full_name', 'ilike', "%{$search}%")
                    ->orWhere('registration_no', 'ilike', "%{$search}%")
                    ->orWhere('nisn', 'ilike', "%{$search}%")
                    ->orWhere('origin_school', 'ilike', "%{$search}%");
            });
        }

        // Tahap pipeline 4 tahap (dipakai menu admin PPDB).
        if ($request->filled('stage')) {
            switch ($request->query('stage')) {
                case 'payment':
                    if (! $request->boolean('include_verified')) {
                        $query->where(function ($q) {
                            $q->where('payment_status', '!=', 'verified')->orWhereNull('payment_status');
                        })->whereNull('user_id');
                    }
                    break;
                case 'selection':
                    $excluded = ['selected', 're_registration_submitted', 'revision', 'accepted_final', 'enrolled'];
                    if (! $request->boolean('include_rejected')) {
                        $excluded[] = 'rejected';
                    }
                    $query->whereNotNull('user_id')->whereNotIn('status', $excluded);
                    break;
                case 're_registration':
                    $query->whereNotNull('user_id')
                        ->whereIn('status', ['selected', 're_registration_submitted', 'revision']);
                    break;
                case 'activation':
                    $query->whereIn('status', ['accepted_final', 'enrolled']);
                    break;
                case 'enrolled':
                    $query->where('status', 'enrolled');
                    break;
            }
        }

        $perPage = max(1, min(500, (int) $request->query('limit', 15)));

        return $query->orderBy('created_at', 'desc')->paginate($perPage);
    }

    /**
     * BE-PPDB-03: Get application detail by ID (with IDOR protection).
     */
    public function getApplication(string $id, Request $request): Applicant
    {
        /** @var User $user */
        $user = $request->user();

        $applicant = Applicant::with([
            'wave',
            'track.requirements',
            'parents',
            'reRegistration',
            'uniforms.uniformItem',
            'documents.file',
            'documents.verifier',
            'statusHistory.actor',
            'user',
            'convertedStudent.user',
            'convertedStudent.guardians.user',
        ])->findOrFail($id);

        // IDOR check: must be owner or have ppdb.applicant.read permission (same school for non-super_admin)
        if ($applicant->user_id !== $user->id) {
            if (! $user->hasPermission('ppdb.applicant.read')) {
                throw new HttpException(403, 'Anda tidak memiliki hak akses untuk melihat data pendaftaran ini');
            }
            if (
                ! $user->hasRole('super_admin')
                && ! empty($user->school_id)
                && ! empty($applicant->wave?->school_id)
                && (string) $applicant->wave->school_id !== (string) $user->school_id
            ) {
                throw new HttpException(403, 'Akses ditolak: Pendaftar berada di luar sekolah penugasan Anda.');
            }
        }

        return $applicant;
    }

    /**
     * Petakan model Applicant ke kontrak JSON yang diharapkan portal admin.
     * Field biodata (nisn/nik/tempat lahir/gender/alamat) tersimpan di step_data,
     * nama ortu di kolom `name`/`parent_type`, dan dokumen butuh relasi file.
     */
    public function presentDetail(Applicant $a): array
    {
        $step = $a->step_data ?? [];
        $personal = is_array($step['personal'] ?? null) ? $step['personal'] : [];
        $school = is_array($step['school'] ?? null) ? $step['school'] : [];
        $originSchool = is_array($step['origin_school'] ?? null) ? $step['origin_school'] : [];
        $stepParents = collect(is_array($step['parents'] ?? null) ? $step['parents'] : []);
        $reRegistration = $a->relationLoaded('reRegistration') ? $a->reRegistration : null;
        $convertedStudent = $a->relationLoaded('convertedStudent') ? $a->convertedStudent : null;
        $primaryGuardian = $convertedStudent?->relationLoaded('guardians')
            ? ($convertedStudent->guardians->firstWhere('pivot.is_primary', true) ?? $convertedStudent->guardians->first())
            : null;

        return [
            'id' => $a->id,
            'user_id' => $a->user_id,
            'student_id' => $a->student_id,
            'wave_id' => $a->wave_id,
            'wave' => $a->wave,
            'track_id' => $a->track_id,
            'track' => $a->track,
            'registration_no' => $a->registration_no,
            'full_name' => $a->full_name,
            'nis' => $convertedStudent?->nis ?? $a->nis,
            'program_choice' => $a->program_choice,
            'program_label' => PPDBInitialFlowService::FIXED_PROGRAMS[$a->program_choice] ?? ucfirst((string) $a->program_choice),
            'whatsapp_number' => $a->whatsapp_number,
            'mother_name' => $a->mother_name,
            'payment_status' => $a->payment_status,
            'payment_reject_reason' => $a->payment_reject_reason,
            'payment_verified_at' => $a->payment_verified_at,
            'account_issued_at' => $a->account_issued_at,
            'whatsapp_sent_at' => $a->whatsapp_sent_at,
            'login_expires_at' => $a->login_expires_at,
            'document_deadline_at' => $a->document_deadline_at,
            'document_extension_until' => $a->document_extension_until,
            'document_extension_count' => (int) ($a->document_extension_count ?? 0),
            'gender' => $a->gender ?? ($personal['gender'] ?? 'L'),
            'birth_place' => $personal['birth_place'] ?? null,
            'birth_date' => $a->birth_date,
            'nisn' => $convertedStudent?->nisn ?? $a->nisn ?? ($personal['nisn'] ?? null),
            'student_account' => $convertedStudent ? [
                'student_id' => $convertedStudent->id,
                'nis' => $convertedStudent->nis,
                'nisn' => $convertedStudent->nisn,
                'username' => $convertedStudent->user?->username,
                'email' => $convertedStudent->user?->email ?? $convertedStudent->email,
                'status' => $convertedStudent->status,
                'guardian_username' => $primaryGuardian?->user?->username,
                'guardian_name' => $primaryGuardian?->full_name,
                'guardian_phone' => $primaryGuardian?->whatsapp_number ?? $primaryGuardian?->phone,
            ] : null,
            'documents_summary' => $this->computeDocumentsSummary($a),
            'nik' => $a->nik_enc ?: ($personal['nik'] ?? null),
            'school_origin' => $originSchool['school_name'] ?? ($school['origin_school'] ?? ($personal['school_origin'] ?? $a->origin_school)),
            'origin_school' => $a->origin_school,
            'phone' => $personal['phone'] ?? ($personal['whatsapp_number'] ?? ($a->user?->phone ?? ($school['phone'] ?? $a->whatsapp_number))),
            'address' => $personal['address'] ?? null,
            'religion' => $personal['religion'] ?? null,
            'status' => $a->status,
            'selection_status' => $a->selection_status,
            'exam_schedule_at' => $a->exam_schedule_at,
            'exam_location' => $a->exam_location,
            'interview_schedule_at' => $a->interview_schedule_at,
            'interview_location' => $a->interview_location,
            'exam_score' => $a->exam_score !== null ? (float) $a->exam_score : null,
            'interview_score' => $a->interview_score !== null ? (float) $a->interview_score : null,
            'program_test_score' => $a->program_test_score !== null ? (float) $a->program_test_score : null,
            'final_selection_score' => $a->final_selection_score !== null ? (float) $a->final_selection_score : null,
            'scored_at' => $a->scored_at,
            'selection_notes' => $a->selection_notes,
            'score' => $a->score,
            'rank' => $a->rank,
            'decision' => $a->decision,
            'created_at' => $a->created_at,
            'updated_at' => $a->updated_at,
            'step_data' => $a->step_data,
            're_registration' => $reRegistration ? [
                'id' => $reRegistration->id,
                'status' => $reRegistration->status,
                'confirmed_at' => $reRegistration->confirmed_at,
                'payment_amount' => $reRegistration->payment_amount,
                'payment_status' => $reRegistration->payment_status,
                'has_payment_proof' => (bool) $reRegistration->payment_proof_file_id,
                'payment_verified_at' => $reRegistration->payment_verified_at,
                'payment_reject_reason' => $reRegistration->payment_reject_reason,
                'dpp_amount' => $reRegistration->dpp_amount,
                'dpp_paid_verified' => (bool) $reRegistration->dpp_paid_verified,
                'dpp_status' => $reRegistration->dpp_status ?? 'belum_bayar',
                'dpp_receipt_no' => $reRegistration->dpp_receipt_no,
                'dpp_verified_at' => $reRegistration->dpp_verified_at,
                'dpp_reject_reason' => $reRegistration->dpp_reject_reason,
                'has_dpp_proof' => (bool) $reRegistration->dpp_proof_file_id,
                'uniform_amount' => $reRegistration->uniform_amount,
                'uniform_paid_verified' => (bool) $reRegistration->uniform_paid_verified,
                'uniform_status' => $reRegistration->uniform_status ?? 'belum_bayar',
                'uniform_receipt_no' => $reRegistration->uniform_receipt_no,
                'uniform_verified_at' => $reRegistration->uniform_verified_at,
                'uniform_reject_reason' => $reRegistration->uniform_reject_reason,
                'has_uniform_proof' => (bool) $reRegistration->uniform_proof_file_id,
                'data_verified_at' => $reRegistration->data_verified_at,
                'notes' => $reRegistration->notes,
            ] : null,
            'uniforms' => $a->relationLoaded('uniforms')
                ? $a->uniforms->map(fn ($u) => [
                    'id' => $u->id,
                    'uniform_item_id' => $u->uniform_item_id,
                    'item_name' => $u->uniformItem?->name ?? 'Item Seragam',
                    'size' => $u->size,
                    'quantity' => (int) $u->quantity,
                    'is_delivered' => (bool) $u->is_delivered,
                    'delivered_at' => $u->delivered_at?->toIso8601String(),
                    'received_by_name' => $u->received_by_name,
                    'notes' => $u->notes,
                ])->values()
                : [],
            'parents' => ($a->parents->isNotEmpty()
                ? $a->parents->map(function ($p) use ($stepParents) {
                    $extra = $stepParents->firstWhere('parent_type', $p->parent_type) ?? [];

                    return [
                        'id' => $p->id,
                        'applicant_id' => $p->applicant_id,
                        'parent_type' => $p->parent_type,
                        'relationship' => $p->parent_type,
                        'name' => $p->name,
                        'full_name' => $p->name,
                        'nik' => $extra['nik'] ?? ($p->nik_enc ?: null),
                        'gender' => $p->gender,
                        'birth_place' => $p->birth_place,
                        'birth_date' => $p->birth_date?->toDateString(),
                        'religion' => $extra['religion'] ?? null,
                        'nationality' => $extra['nationality'] ?? 'WNI',
                        'education' => $p->education,
                        'phone' => $p->phone,
                        'whatsapp_number' => $p->whatsapp_number,
                        'email' => $p->email,
                        'occupation' => $p->occupation,
                        'income' => $p->income_range,
                        'income_range' => $p->income_range,
                        'special_needs' => $extra['special_needs'] ?? null,
                        'address' => $p->address,
                        'rt_rw' => $extra['rt_rw'] ?? null,
                        'dusun' => $extra['dusun'] ?? null,
                        'village' => $extra['village'] ?? null,
                        'district' => $extra['district'] ?? null,
                        'city' => $extra['city'] ?? null,
                        'province' => $extra['province'] ?? null,
                        'postal_code' => $extra['postal_code'] ?? null,
                        'latitude' => $extra['latitude'] ?? null,
                        'longitude' => $extra['longitude'] ?? null,
                        'domicile_same_as_ktp' => (bool) ($extra['domicile_same_as_ktp'] ?? false),
                        'domicile_same_as_father' => (bool) ($extra['domicile_same_as_father'] ?? false),
                        'ktp_address' => $extra['ktp_address'] ?? null,
                        'ktp_latitude' => $extra['ktp_latitude'] ?? null,
                        'ktp_longitude' => $extra['ktp_longitude'] ?? null,
                        'work_address' => $p->work_address,
                        'is_alive' => (bool) $p->is_alive,
                        'is_primary_contact' => (bool) $p->is_primary_contact,
                    ];
                })->values()
                : $stepParents
                    ->filter(fn ($sp) => is_array($sp) && trim((string) ($sp['name'] ?? $sp['full_name'] ?? '')) !== '')
                    ->values()
                    ->map(fn ($sp, $idx) => [
                        'id' => 'draft-parent-'.$idx,
                        'applicant_id' => $a->id,
                        'parent_type' => $sp['parent_type'] ?? 'wali',
                        'relationship' => $sp['parent_type'] ?? 'wali',
                        'name' => $sp['name'] ?? ($sp['full_name'] ?? ''),
                        'full_name' => $sp['name'] ?? ($sp['full_name'] ?? ''),
                        'nik' => $sp['nik'] ?? null,
                        'gender' => $sp['gender'] ?? null,
                        'birth_place' => $sp['birth_place'] ?? null,
                        'birth_date' => $sp['birth_date'] ?? null,
                        'religion' => $sp['religion'] ?? null,
                        'nationality' => $sp['nationality'] ?? 'WNI',
                        'education' => $sp['education'] ?? null,
                        'phone' => $sp['phone'] ?? null,
                        'whatsapp_number' => $sp['whatsapp_number'] ?? ($sp['phone'] ?? null),
                        'email' => $sp['email'] ?? null,
                        'occupation' => $sp['occupation'] ?? null,
                        'income' => $sp['income_range'] ?? null,
                        'income_range' => $sp['income_range'] ?? null,
                        'special_needs' => $sp['special_needs'] ?? null,
                        'address' => $sp['address'] ?? null,
                        'rt_rw' => $sp['rt_rw'] ?? null,
                        'dusun' => $sp['dusun'] ?? null,
                        'village' => $sp['village'] ?? null,
                        'district' => $sp['district'] ?? null,
                        'city' => $sp['city'] ?? null,
                        'province' => $sp['province'] ?? null,
                        'postal_code' => $sp['postal_code'] ?? null,
                        'latitude' => $sp['latitude'] ?? null,
                        'longitude' => $sp['longitude'] ?? null,
                        'domicile_same_as_ktp' => (bool) ($sp['domicile_same_as_ktp'] ?? false),
                        'domicile_same_as_father' => (bool) ($sp['domicile_same_as_father'] ?? false),
                        'ktp_address' => $sp['ktp_address'] ?? null,
                        'ktp_latitude' => $sp['ktp_latitude'] ?? null,
                        'ktp_longitude' => $sp['ktp_longitude'] ?? null,
                        'work_address' => $sp['work_address'] ?? null,
                        'is_alive' => (bool) ($sp['is_alive'] ?? true),
                        'is_primary_contact' => (bool) ($sp['is_primary_contact'] ?? false),
                    ])->values()),
            'documents' => $a->documents->map(fn ($d) => [
                'id' => $d->id,
                'applicant_id' => $d->applicant_id,
                'document_type' => $d->document_type,
                'file_id' => $d->file_id,
                'status' => $d->status,
                'reject_reason' => $d->reject_reason,
                'verified_by' => $d->verified_by,
                'file' => $d->file ? [
                    'id' => $d->file->id,
                    'filename' => basename((string) $d->file->object_key),
                    'original_name' => basename((string) $d->file->object_key),
                    'mime_type' => $d->file->mime_type,
                    'size' => $d->file->size_bytes,
                    'path' => $d->file->object_key,
                ] : null,
                'verifier' => $d->verifier ? [
                    'id' => $d->verifier->id,
                    'name' => $d->verifier->username,
                    'email' => $d->verifier->email,
                ] : null,
                'created_at' => $d->created_at,
                'updated_at' => $d->updated_at,
            ])->values(),
            'statusHistory' => $a->statusHistory->map(fn ($h) => [
                'id' => $h->id,
                'applicant_id' => $h->applicant_id,
                'from_status' => $h->from_status,
                'to_status' => $h->to_status,
                'note' => $h->note,
                'actor_id' => $h->actor_id,
                'actor' => $h->actor ? [
                    'id' => $h->actor->id,
                    'name' => $h->actor->username,
                    'email' => $h->actor->email,
                ] : null,
                'created_at' => $h->created_at,
            ])->values(),
        ];
    }

    /**
     * BE-PPDB-03: Create draft application.
     */
    public function createApplication(array $data, Request $request): Applicant
    {
        /** @var User $user */
        $user = $request->user();

        return DB::transaction(function () use ($data, $user, $request) {
            // 1. Resolve Wave
            if (! empty($data['wave_id'])) {
                $wave = PPDBWave::findOrFail($data['wave_id']);
                if ($wave->status !== 'aktif' || Carbon::now()->lt($wave->open_at) || Carbon::now()->gt($wave->close_at)) {
                    throw new HttpException(400, 'Gelombang pendaftaran yang dipilih sedang tidak aktif');
                }
            } else {
                $wave = PPDBWave::where('status', 'aktif')
                    ->where('open_at', '<=', Carbon::now())
                    ->where('close_at', '>=', Carbon::now())
                    ->first();

                if (! $wave) {
                    throw new HttpException(400, 'Tidak ada gelombang SPMB yang aktif saat ini');
                }
            }

            // 2. Validate Track belongs to Wave
            $track = PPDBTrack::where('id', $data['track_id'])
                ->where('wave_id', $wave->id)
                ->first();

            if (! $track) {
                throw new HttpException(400, 'Jalur pendaftaran yang dipilih tidak terdaftar pada gelombang ini');
            }

            // 3. Check 1 NIK = 1 active registration in wave (P0-22: blind index nik_hash)
            if ($this->hasDuplicateActiveNik($wave->id, (string) $data['nik'])) {
                throw new HttpException(400, 'NIK ini sudah terdaftar dalam pendaftaran SPMB yang aktif');
            }

            // Check if user already has active registration in this wave
            $existingUserApp = Applicant::where('wave_id', $wave->id)
                ->where('user_id', $user->id)
                ->whereNotIn('status', ['rejected', 'cancelled'])
                ->first();

            if ($existingUserApp) {
                throw new HttpException(400, 'Anda sudah memiliki formulir pendaftaran aktif pada gelombang ini');
            }

            // 4. Draft Registration Number
            $draftRegNo = 'DFT-'.Carbon::now()->format('Ymd').'-'.strtoupper(Str::random(5));

            // 5. Create Applicant (P0-22: jangan simpan NIK plaintext di JSON step_data)
            $applicant = Applicant::create([
                'wave_id' => $wave->id,
                'track_id' => $track->id,
                'user_id' => $user->id,
                'registration_no' => $draftRegNo,
                'nik_enc' => trim((string) $data['nik']),
                'full_name' => $data['full_name'],
                'birth_date' => $data['birth_date'],
                'status' => 'draft',
                'step_data' => [
                    'current_step' => 1,
                    'personal' => [
                        'full_name' => $data['full_name'],
                        'birth_date' => $data['birth_date'],
                    ],
                ],
            ]);

            // 6. Record Status History
            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => 'new',
                'to_status' => 'draft',
                'note' => 'Inisialisasi draf formulir pendaftaran',
                'actor_id' => $user->id,
            ]);

            // 7. Audit Log
            $this->logAudit(
                $user->id,
                'ppdb_application.created',
                'Applicant',
                $applicant->id,
                null,
                [
                    'registration_no' => $draftRegNo,
                    'wave_id' => $wave->id,
                    'track_id' => $track->id,
                ],
                $request
            );

            return $applicant->fresh(['wave', 'track']);
        });
    }

    /**
     * BE-PPDB-03: Update specific form step (Autosave).
     * Rule: After submit, data is locked and only editable if status is 'revision'.
     */
    public function updateStep(string $id, string $step, array $data, Request $request): Applicant
    {
        /** @var User $user */
        $user = $request->user();

        return DB::transaction(function () use ($id, $step, $data, $user, $request) {
            $applicant = Applicant::findOrFail($id);

            // IDOR Protection
            if ($applicant->user_id !== $user->id && ! $user->hasPermission('ppdb.applicant.verify')) {
                throw new HttpException(403, 'Anda tidak berhak mengubah data pendaftaran ini');
            }

            // Lock Rule: only editable if draft or revision
            if ($applicant->status !== 'draft' && $applicant->status !== 'revision') {
                throw new HttpException(400, 'Data pendaftaran telah dikunci dan tidak dapat diubah kecuali dalam status revisi');
            }

            $oldAuditMeta = [
                'status' => $applicant->status,
                'track_id' => $applicant->track_id,
            ];
            $stepData = $applicant->step_data ?? [];

            // Step dispatching
            switch ($step) {
                case '1':
                case 'personal':
                    if (isset($data['full_name'])) {
                        $applicant->full_name = $data['full_name'];
                    }
                    if (isset($data['birth_date'])) {
                        $applicant->birth_date = $data['birth_date'];
                    }
                    if (isset($data['nik'])) {
                        $trimmedNik = trim((string) $data['nik']);
                        if ($this->hasDuplicateActiveNik($applicant->wave_id, $trimmedNik, $applicant->id)) {
                            throw new HttpException(400, 'NIK ini sudah terdaftar dalam pendaftaran SPMB yang aktif');
                        }
                        $applicant->nik_enc = $trimmedNik;
                    }
                    if (isset($data['track_id']) && $data['track_id'] !== $applicant->track_id) {
                        $track = PPDBTrack::where('id', $data['track_id'])
                            ->where('wave_id', $applicant->wave_id)
                            ->first();
                        if ($track) {
                            $applicant->track_id = $track->id;
                        }
                    }
                    $existingPersonal = is_array($stepData['personal'] ?? null) ? $stepData['personal'] : [];
                    unset($existingPersonal['nik']);
                    $stepData['personal'] = array_merge($existingPersonal, Arr::except($data, ['nik']));
                    break;

                case '2':
                case 'parent':
                    $existingParent = is_array($stepData['parent'] ?? null) ? $stepData['parent'] : [];
                    $stepData['parent'] = array_merge($existingParent, $data);

                    $parentEntries = [];
                    if (isset($data['parents']) && is_array($data['parents'])) {
                        foreach ($data['parents'] as $parentInfo) {
                            $name = trim((string) ($parentInfo['name'] ?? ''));
                            if ($name === '') {
                                continue;
                            }
                            $parentEntries[] = [
                                'parent_type' => $parentInfo['parent_type'] ?? 'wali',
                                'name' => $name,
                                'occupation' => $parentInfo['occupation'] ?? null,
                                'income_range' => $parentInfo['income_range'] ?? ($data['income_range'] ?? null),
                                'phone' => $parentInfo['phone'] ?? null,
                            ];
                        }
                    } else {
                        if (! empty(trim((string) ($data['father_name'] ?? '')))) {
                            $parentEntries[] = [
                                'parent_type' => 'ayah',
                                'name' => trim((string) $data['father_name']),
                                'occupation' => $data['father_job'] ?? null,
                                'income_range' => $data['income_range'] ?? null,
                                'phone' => $data['father_phone'] ?? null,
                            ];
                        }
                        if (! empty(trim((string) ($data['mother_name'] ?? '')))) {
                            $parentEntries[] = [
                                'parent_type' => 'ibu',
                                'name' => trim((string) $data['mother_name']),
                                'occupation' => $data['mother_job'] ?? null,
                                'income_range' => $data['income_range'] ?? null,
                                'phone' => $data['mother_phone'] ?? null,
                            ];
                        }
                    }

                    if (! empty($parentEntries)) {
                        $applicant->parents()->delete();
                        foreach ($parentEntries as $entry) {
                            $applicant->parents()->create($entry);
                        }
                    }
                    break;

                case '3':
                case 'school':
                    $existingSchool = is_array($stepData['school'] ?? null) ? $stepData['school'] : [];
                    $normalizedSchool = $data;
                    // Kompatibilitas mundur: dukung baik format flat (origin_school, npsn) maupun nested (school.name)
                    if (empty($normalizedSchool['origin_school']) && ! empty($data['school']['name'])) {
                        $normalizedSchool['origin_school'] = $data['school']['name'];
                    }
                    if (empty($normalizedSchool['npsn']) && ! empty($data['school']['npsn'])) {
                        $normalizedSchool['npsn'] = $data['school']['npsn'];
                    }
                    $stepData['school'] = array_merge($existingSchool, $normalizedSchool);
                    break;

                case '4':
                case 'track':
                    $stepData['track'] = $data;
                    if (isset($data['track_id']) && $data['track_id'] !== $applicant->track_id) {
                        $track = PPDBTrack::where('id', $data['track_id'])
                            ->where('wave_id', $applicant->wave_id)
                            ->firstOrFail();
                        $applicant->track_id = $track->id;
                    }
                    break;

                default:
                    $stepData[$step] = $data;
                    break;
            }

            $stepData['last_updated_step'] = $step;
            $applicant->step_data = $stepData;
            $applicant->save();

            $this->logAudit(
                $user->id,
                'ppdb_application.step_updated',
                'Applicant',
                $applicant->id,
                $oldAuditMeta,
                [
                    'step' => $step,
                    'status' => $applicant->status,
                    'track_id' => $applicant->track_id,
                    'updated_fields' => array_values(array_keys($data)),
                ],
                $request
            );

            return $applicant->fresh(['wave', 'track', 'parents']);
        });
    }

    /**
     * BE-PPDB-03: Submit application.
     * Generates official registration number, locks data, updates status to 'submitted'.
     */
    public function submitApplication(string $id, Request $request): Applicant
    {
        /** @var User $user */
        $user = $request->user();

        return DB::transaction(function () use ($id, $user, $request) {
            $applicant = Applicant::lockForUpdate()->findOrFail($id);

            // IDOR Protection
            if ($applicant->user_id !== $user->id && ! $user->hasPermission('ppdb.applicant.verify')) {
                throw new HttpException(403, 'Anda tidak berhak mengirimkan pendaftaran ini');
            }

            // Only draft or revision can be submitted
            if ($applicant->status !== 'draft' && $applicant->status !== 'revision') {
                throw new HttpException(400, 'Pendaftaran sudah dikirimkan atau sedang diproses');
            }

            // P0: Validasi status gelombang aktif dan rentang jadwal pendaftaran (open_at s.d. close_at)
            $wave = $applicant->wave;
            if (! $wave) {
                throw new HttpException(400, 'Gelombang pendaftaran tidak valid atau tidak ditemukan');
            }

            $now = Carbon::now();
            if ($wave->status !== 'aktif' || $now->lt($wave->open_at) || $now->gt($wave->close_at)) {
                throw new HttpException(400, 'Gelombang pendaftaran telah ditutup atau sedang tidak aktif');
            }

            $stepData = $applicant->step_data ?? [];

            // Validation: require personal data and parent data
            if (empty($applicant->full_name) || empty($applicant->birth_date)) {
                throw new HttpException(400, 'Data diri calon siswa belum lengkap');
            }

            if (! $applicant->parents()->exists() && empty($stepData['parent'])) {
                throw new HttpException(400, 'Data orang tua / wali wajib diisi sebelum mengirimkan pendaftaran');
            }

            $oldStatus = $applicant->status;

            // Generate unique official registration number atomically if currently draft (3599-27-01-001)
            if (str_starts_with($applicant->registration_no, 'DFT-')) {
                $applicant->registration_no = PPDBInitialFlowService::generateOfficialRegistrationNo($wave);
            }

            $applicant->status = 'submitted';
            $applicant->save();

            // Record status history
            ApplicantStatusHistory::create([
                'applicant_id' => $applicant->id,
                'from_status' => $oldStatus,
                'to_status' => 'submitted',
                'note' => 'Formulir pendaftaran berhasil disubmit secara resmi',
                'actor_id' => $user->id,
            ]);

            // Audit Log
            $this->logAudit(
                $user->id,
                'ppdb_application.submitted',
                'Applicant',
                $applicant->id,
                ['status' => $oldStatus],
                [
                    'status' => 'submitted',
                    'registration_no' => $applicant->registration_no,
                ],
                $request
            );

            return $applicant->fresh(['wave', 'track', 'parents', 'statusHistory']);
        });
    }

    /**
     * P0-22: Deteksi duplikasi NIK aktif dalam gelombang menggunakan blind index nik_hash (O(1))
     * dengan fallback aman hanya untuk baris legacy sebelum kolom nik_hash terisi.
     */
    protected function hasDuplicateActiveNik(string $waveId, string $nik, ?string $excludeApplicantId = null): bool
    {
        $trimmedNik = trim($nik);
        $nikHash = Applicant::hashNik($trimmedNik);

        $baseQuery = Applicant::where('wave_id', $waveId)
            ->whereNotIn('status', ['rejected', 'cancelled']);

        if ($excludeApplicantId !== null) {
            $baseQuery->where('id', '!=', $excludeApplicantId);
        }

        if ((clone $baseQuery)->where('nik_hash', $nikHash)->exists()) {
            return true;
        }

        $legacyRows = (clone $baseQuery)
            ->whereNull('nik_hash')
            ->select(['id', 'nik_enc'])
            ->get();

        foreach ($legacyRows as $legacy) {
            if ((string) $legacy->nik_enc === $trimmedNik) {
                return true;
            }
        }

        return false;
    }

    /**
     * Hitung kelengkapan berkas persyaratan pendaftar (untuk validasi jadwal ujian & monitoring spreadsheet).
     *
     * @return array{is_complete: bool, required_count: int, uploaded_count: int, valid_count: int, rejected_count: int, missing_labels: array<int, string>}
     */
    public function computeDocumentsSummary(Applicant $applicant): array
    {
        $docs = $applicant->relationLoaded('documents') ? $applicant->documents : $applicant->documents()->get();
        $activeDocs = $docs->filter(fn ($d) => $d->status !== 'ditolak');
        $uploadedCodes = $activeDocs
            ->map(fn ($d) => strtoupper(trim((string) $d->document_type)))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $rejectedCount = $docs->where('status', 'ditolak')->count();
        $validCount = $docs->where('status', 'valid')->count();

        $trackReqs = $applicant->relationLoaded('track')
            ? ($applicant->track?->relationLoaded('requirements') ? $applicant->track->requirements : $applicant->track?->requirements()->get())
            : null;
        $mandatoryTrackReqs = $trackReqs?->where('is_required', true)->values();

        $missingLabels = [];
        if ($mandatoryTrackReqs && $mandatoryTrackReqs->isNotEmpty()) {
            $requiredCount = $mandatoryTrackReqs->count();
            foreach ($mandatoryTrackReqs as $req) {
                $code = strtoupper(trim((string) $req->document_type));
                if (! in_array($code, $uploadedCodes, true)) {
                    $missingLabels[] = $req->description ?: $code;
                }
            }
            $uploadedRequiredCount = $requiredCount - count($missingLabels);
        } else {
            $coreDocs = [
                'KK' => 'Kartu Keluarga (KK)',
                'AKTA' => 'Akta Kelahiran',
                'IJAZAH_SKL' => 'Ijazah / SKL SD',
                'PAS_FOTO' => 'Pas Foto Murid',
                'RAPOR' => 'Scan Rapor SD',
            ];
            foreach ($coreDocs as $code => $label) {
                if (! in_array($code, $uploadedCodes, true)) {
                    $missingLabels[] = $label;
                }
            }
            $hasParentKtp = count(array_intersect($uploadedCodes, ['KTP_AYAH', 'KTP_IBU', 'KTP_WALI', 'KTP_ORTU'])) > 0;
            if (! $hasParentKtp) {
                $missingLabels[] = 'KTP Orang Tua / Wali';
            }
            $requiredCount = count($coreDocs) + 1;
            $uploadedRequiredCount = $requiredCount - count($missingLabels);
        }

        return [
            'is_complete' => $missingLabels === [] && $rejectedCount === 0,
            'required_count' => $requiredCount,
            'uploaded_count' => max(0, $uploadedRequiredCount),
            'valid_count' => $validCount,
            'rejected_count' => $rejectedCount,
            'missing_labels' => $missingLabels,
        ];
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
