<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\ExamQuestion;
use App\Models\Question;
use App\Models\QuestionBank;
use App\Models\QuestionOption;
use App\Models\School;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use App\Support\PaginationHelper;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class QuestionBankService
{
    /**
     * BE-CBT-01: Daftar paket bank soal.
     */
    public function listQuestionBanks(array $filters, Request $request): LengthAwarePaginator
    {
        $currentUser = $request->user();
        $query = QuestionBank::with(['subject', 'gradeLevel', 'owner'])
            ->withCount('questions')
            ->orderBy('created_at', 'desc');

        if ($currentUser) {
            $this->assertCanAccessBankScope($currentUser);
            $this->applyBankScopeToQuery($query, $currentUser);
        }

        if (! empty($filters['subject_id'])) {
            $query->where('subject_id', $filters['subject_id']);
        }

        if (! empty($filters['grade_level_id'])) {
            $query->where('grade_level_id', $filters['grade_level_id']);
        }

        if (! empty($filters['search'])) {
            $keyword = '%'.trim((string) $filters['search']).'%';
            $query->whereIlike('name', $keyword);
        }

        return $query->paginate(PaginationHelper::clamp($filters['per_page'] ?? null, 15));
    }

    /**
     * BE-CBT-01: Simpan paket bank soal baru.
     */
    public function createQuestionBank(array $data, Request $request): QuestionBank
    {
        /** @var User $currentUser */
        $currentUser = $request->user();
        if (! $this->isTrustedCliImport($request)) {
            $this->assertCanAccessBankScope($currentUser);
        }

        $this->assertSubjectSchoolIntegrity($data['subject_id'] ?? null, $currentUser);

        $bank = QuestionBank::create([
            'name' => $data['name'],
            'subject_id' => $data['subject_id'],
            'grade_level_id' => $data['grade_level_id'] ?? null,
            'owner_id' => $currentUser->id,
            'school_id' => $currentUser->school_id,
        ]);

        $this->logAudit(
            $currentUser->id,
            'question_bank.create',
            'question_banks',
            $bank->id,
            null,
            $data,
            $request
        );

        return $bank->load(['subject', 'gradeLevel', 'owner']);
    }

    /**
     * BE-CBT-01: Detail paket bank soal.
     */
    public function getQuestionBank(string $id, ?Request $request = null): QuestionBank
    {
        $bank = QuestionBank::with(['subject', 'gradeLevel', 'owner'])
            ->withCount('questions')
            ->findOrFail($id);

        if ($request?->user()) {
            $this->verifyBankAccess($bank, $request->user());
        }

        return $bank;
    }

    /**
     * BE-CBT-01: Perbarui paket bank soal.
     */
    public function updateQuestionBank(string $id, array $data, Request $request): QuestionBank
    {
        $bank = QuestionBank::findOrFail($id);
        if ($request->user()) {
            $this->verifyBankAccess($bank, $request->user(), true);
            $targetSubjectId = $data['subject_id'] ?? $bank->subject_id;
            $this->assertSubjectSchoolIntegrity($targetSubjectId, $request->user());
        }
        $oldData = $bank->only(['name', 'subject_id', 'grade_level_id']);

        $bank->update([
            'name' => $data['name'] ?? $bank->name,
            'subject_id' => $data['subject_id'] ?? $bank->subject_id,
            'grade_level_id' => array_key_exists('grade_level_id', $data) ? $data['grade_level_id'] : $bank->grade_level_id,
        ]);

        $this->logAudit(
            $request->user()?->id,
            'question_bank.update',
            'question_banks',
            $bank->id,
            $oldData,
            $data,
            $request
        );

        return $bank->fresh(['subject', 'gradeLevel', 'owner']);
    }

    /**
     * BE-CBT-01: Hapus paket bank soal.
     */
    public function deleteQuestionBank(string $id, Request $request): void
    {
        $bank = QuestionBank::findOrFail($id);
        if ($request->user()) {
            $this->verifyBankAccess($bank, $request->user(), true);
        }

        $hasUsedInExam = ExamQuestion::whereHas('question', fn ($q) => $q->where('bank_id', $id))->exists();
        if ($hasUsedInExam) {
            throw new HttpException(422, 'Bank soal tidak dapat dihapus karena memuat butir soal yang sudah digunakan dalam pelaksanaan ujian.');
        }

        $bank->delete();

        $this->logAudit(
            $request->user()?->id,
            'question_bank.delete',
            'question_banks',
            $id,
            ['name' => $bank->name],
            null,
            $request
        );
    }

    /**
     * BE-CBT-01: Daftar butir soal dengan filter komprehensif.
     */
    public function listQuestions(array $filters, ?Request $request = null): LengthAwarePaginator
    {
        $currentUser = $request?->user() ?? request()?->user();
        $query = Question::with(['bank.subject', 'options'])
            ->orderBy('created_at', 'desc');

        if ($currentUser) {
            $this->assertCanAccessBankScope($currentUser);
            $query->whereHas('bank', fn ($b) => $this->applyBankScopeToQuery($b, $currentUser));
        }

        if (! empty($filters['bank_id'])) {
            $query->where('bank_id', $filters['bank_id']);
        }

        if (! empty($filters['subject_id'])) {
            $query->whereHas('bank', fn ($b) => $b->where('subject_id', $filters['subject_id']));
        }

        if (! empty($filters['grade_level_id'])) {
            $query->whereHas('bank', fn ($b) => $b->where('grade_level_id', $filters['grade_level_id']));
        }

        if (! empty($filters['question_type'])) {
            $type = $filters['question_type'];
            if ($type === 'pg' || $type === 'pilihan_ganda') {
                $query->whereIn('question_type', ['pg', 'pilihan_ganda']);
            } else {
                $query->where('question_type', $type);
            }
        }

        if (! empty($filters['cognitive_level'])) {
            $query->where('cognitive_level', $filters['cognitive_level']);
        }

        if (! empty($filters['difficulty'])) {
            $query->where('difficulty', $filters['difficulty']);
        }

        if (! empty($filters['search'])) {
            $keyword = '%'.trim((string) $filters['search']).'%';
            $isPgsql = DB::getDriverName() === 'pgsql';

            $query->where(function ($q) use ($keyword, $isPgsql) {
                $q->whereIlike('cp_code', $keyword);
                if ($isPgsql) {
                    $q->orWhereRaw("body->>'content' ILIKE ?", [$keyword]);
                } else {
                    $q->orWhereRaw("LOWER(json_extract(body, '$.content')) LIKE LOWER(?)", [$keyword]);
                }
            });
        }

        return $query->paginate(PaginationHelper::clamp($filters['per_page'] ?? null, 15));
    }

    /**
     * BE-CBT-01: Simpan butir soal baru beserta pilihan jawaban.
     */
    public function createQuestion(array $data, Request $request): Question
    {
        $bank = QuestionBank::findOrFail($data['bank_id']);
        if ($request->user()) {
            $this->verifyBankAccess($bank, $request->user(), true);
        }

        return DB::transaction(function () use ($data, $request) {
            $body = $data['body'];
            if (! empty($data['answer_key'])) {
                $body['answer_key'] = $data['answer_key'];
            }

            $question = Question::create([
                'bank_id' => $data['bank_id'],
                'question_type' => $data['question_type'],
                'body' => $body,
                'cp_code' => $data['cp_code'] ?? null,
                'cognitive_level' => $data['cognitive_level'] ?? 'MOTS',
                'difficulty' => $data['difficulty'] ?? 3,
                'weight' => $data['weight'] ?? 1.0,
                'explanation' => $data['explanation'] ?? null,
                'version' => 1,
                'status' => $data['status'] ?? 'draft',
            ]);

            if (! empty($data['options']) && is_array($data['options'])) {
                foreach ($data['options'] as $opt) {
                    $optionBody = $opt['body'] ?? ($opt['text'] ?? null);
                    if (is_string($optionBody)) {
                        $optionBody = ['text' => $optionBody];
                    }

                    QuestionOption::create([
                        'question_id' => $question->id,
                        'label' => $opt['label'],
                        'body' => $optionBody,
                        'is_correct' => (bool) ($opt['is_correct'] ?? false),
                        'match_key' => $opt['match_key'] ?? null,
                    ]);
                }
            }

            $this->logAudit(
                $request->user()?->id,
                'question.create',
                'questions',
                $question->id,
                null,
                ['bank_id' => $question->bank_id, 'type' => $question->question_type],
                $request
            );

            return $question->load(['bank.subject', 'options']);
        });
    }

    /**
     * BE-CBT-01: Ambil detail butir soal beserta opsi jawaban.
     */
    public function getQuestion(string $id, ?Request $request = null): Question
    {
        $question = Question::with(['bank.subject', 'bank.gradeLevel', 'options'])
            ->findOrFail($id);

        if ($request?->user() && $question->bank) {
            $this->verifyBankAccess($question->bank, $request->user());
        }

        return $question;
    }

    /**
     * BE-CBT-01: Perbarui butir soal.
     * Aturan PRD: Soal yang sudah dipakai ujian terkunci edit -> otomatis buat versi baru.
     */
    public function updateQuestion(string $id, array $data, Request $request): Question
    {
        $existing = Question::with(['options', 'bank'])->findOrFail($id);
        if ($request->user() && $existing->bank) {
            $this->verifyBankAccess($existing->bank, $request->user(), true);
        }
        if ($request->user() && ! empty($data['bank_id']) && (string) $data['bank_id'] !== (string) $existing->bank_id) {
            $targetBank = QuestionBank::findOrFail($data['bank_id']);
            $this->verifyBankAccess($targetBank, $request->user(), true);
        }
        $isUsedInExam = ExamQuestion::where('question_id', $id)->exists();

        return DB::transaction(function () use ($existing, $isUsedInExam, $data, $request) {
            if ($isUsedInExam) {
                // Buat versi baru untuk menjaga integritas data ujian yang sedang berjalan/arsip
                $newQuestion = Question::create([
                    'bank_id' => $data['bank_id'] ?? $existing->bank_id,
                    'question_type' => $data['question_type'] ?? $existing->question_type,
                    'body' => $data['body'] ?? $existing->body,
                    'cp_code' => array_key_exists('cp_code', $data) ? $data['cp_code'] : $existing->cp_code,
                    'cognitive_level' => $data['cognitive_level'] ?? $existing->cognitive_level,
                    'difficulty' => $data['difficulty'] ?? $existing->difficulty,
                    'weight' => $data['weight'] ?? $existing->weight,
                    'explanation' => array_key_exists('explanation', $data) ? $data['explanation'] : $existing->explanation,
                    'version' => $existing->version + 1,
                    'status' => $data['status'] ?? $existing->status,
                ]);

                $optionsToSave = $data['options'] ?? $existing->options->toArray();
                foreach ($optionsToSave as $opt) {
                    QuestionOption::create([
                        'question_id' => $newQuestion->id,
                        'label' => $opt['label'],
                        'body' => $opt['body'],
                        'is_correct' => (bool) ($opt['is_correct'] ?? false),
                        'match_key' => $opt['match_key'] ?? null,
                    ]);
                }

                $this->logAudit(
                    $request->user()?->id,
                    'question.version_increment',
                    'questions',
                    $newQuestion->id,
                    ['parent_id' => $existing->id, 'old_version' => $existing->version],
                    ['new_version' => $newQuestion->version],
                    $request
                );

                return $newQuestion->load(['bank.subject', 'options']);
            }

            // Jika belum pernah dipakai ujian, lakukan update langsung
            $existing->update([
                'bank_id' => $data['bank_id'] ?? $existing->bank_id,
                'question_type' => $data['question_type'] ?? $existing->question_type,
                'body' => $data['body'] ?? $existing->body,
                'cp_code' => array_key_exists('cp_code', $data) ? $data['cp_code'] : $existing->cp_code,
                'cognitive_level' => $data['cognitive_level'] ?? $existing->cognitive_level,
                'difficulty' => $data['difficulty'] ?? $existing->difficulty,
                'weight' => $data['weight'] ?? $existing->weight,
                'explanation' => array_key_exists('explanation', $data) ? $data['explanation'] : $existing->explanation,
                'status' => $data['status'] ?? $existing->status,
            ]);

            if (isset($data['options']) && is_array($data['options'])) {
                $existing->options()->delete();
                foreach ($data['options'] as $opt) {
                    QuestionOption::create([
                        'question_id' => $existing->id,
                        'label' => $opt['label'],
                        'body' => $opt['body'],
                        'is_correct' => (bool) ($opt['is_correct'] ?? false),
                        'match_key' => $opt['match_key'] ?? null,
                    ]);
                }
            }

            $this->logAudit(
                $request->user()?->id,
                'question.update',
                'questions',
                $existing->id,
                null,
                $data,
                $request
            );

            return $existing->fresh(['bank.subject', 'options']);
        });
    }

    /**
     * BE-CBT-01: Hapus butir soal.
     */
    public function deleteQuestion(string $id, Request $request): void
    {
        $question = Question::with('bank')->findOrFail($id);
        if ($request->user() && $question->bank) {
            $this->verifyBankAccess($question->bank, $request->user(), true);
        }

        if (ExamQuestion::where('question_id', $id)->exists()) {
            throw new HttpException(422, 'Butir soal tidak dapat dihapus karena sudah digunakan dalam ujian. Silakan nonaktifkan atau arsipkan soal.');
        }

        $question->delete();

        $this->logAudit(
            $request->user()?->id,
            'question.delete',
            'questions',
            $id,
            ['bank_id' => $question->bank_id, 'type' => $question->question_type],
            null,
            $request
        );
    }

    /**
     * BE-CBT-01: Import massal butir soal ke dalam bank soal.
     */
    public function importQuestions(array $data, Request $request): array
    {
        $bank = QuestionBank::findOrFail($data['bank_id']);
        if ($request->user()) {
            $this->verifyBankAccess($bank, $request->user(), true, $this->isTrustedCliImport($request));
        }
        $createdList = [];

        DB::transaction(function () use ($data, $bank, &$createdList, $request) {
            foreach ($data['questions'] as $qData) {
                $question = Question::create([
                    'bank_id' => $bank->id,
                    'question_type' => $qData['question_type'],
                    'body' => $qData['body'],
                    'cp_code' => $qData['cp_code'] ?? null,
                    'cognitive_level' => $qData['cognitive_level'] ?? 'MOTS',
                    'difficulty' => $qData['difficulty'] ?? 3,
                    'weight' => $qData['weight'] ?? 1.0,
                    'explanation' => $qData['explanation'] ?? null,
                    'version' => 1,
                    'status' => 'aktif',
                ]);

                if (! empty($qData['options']) && is_array($qData['options'])) {
                    foreach ($qData['options'] as $opt) {
                        QuestionOption::create([
                            'question_id' => $question->id,
                            'label' => $opt['label'],
                            'body' => $opt['body'],
                            'is_correct' => (bool) ($opt['is_correct'] ?? false),
                            'match_key' => $opt['match_key'] ?? null,
                        ]);
                    }
                }

                $createdList[] = $question->load('options');
            }

            $this->logAudit(
                $request->user()?->id,
                'question.import',
                'questions',
                $bank->id,
                null,
                ['count' => count($createdList), 'bank_id' => $bank->id],
                $request
            );
        });

        return [
            'bank_id' => $bank->id,
            'imported_count' => count($createdList),
            'questions' => $createdList,
        ];
    }

    protected function isCbtAdmin(User $user): bool
    {
        if ($user->hasRole('super_admin')) {
            return true;
        }

        // Do not grant access by role name alone; require explicit cbt.bank.write permission
        // and never bypass teacher ownership boundaries when a teacher profile is attached.
        if (! $user->hasPermission('cbt.bank.write') || $user->teacher) {
            return false;
        }

        return $user->hasRole(['admin', 'admin_tu', 'admin_kurikulum', 'curriculum', 'principal', 'cbt_operator']);
    }

    protected function isTrustedCliImport(?Request $request): bool
    {
        return $request !== null
            && $request->attributes->get('trusted_cli_import') === true
            && $request->path() === 'cli/cbt-import';
    }

    protected function assertSubjectSchoolIntegrity(?string $subjectId, User $user): void
    {
        if ($user->hasRole('super_admin') || empty($subjectId)) {
            return;
        }

        if (empty($user->school_id) && School::query()->exists()) {
            throw new HttpException(403, 'Akses ditolak: Akun Anda belum memiliki cakupan sekolah.');
        }

        $subject = Subject::find($subjectId);
        if ($subject && ! empty($subject->school_id) && (string) $subject->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Mata pelajaran berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertCanAccessBankScope(User $user): void
    {
        if ($user->hasRole('super_admin') || $user->hasPermission('cbt.bank.write')) {
            return;
        }

        throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki izin mengelola bank soal.');
    }

    protected function applyBankScopeToQuery($query, User $user): void
    {
        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where(function ($q) use ($user) {
                    $q->whereNull('school_id')->orWhere('school_id', $user->school_id);
                })->where(function ($q) use ($user) {
                    $q->whereDoesntHave('subject')
                        ->orWhereHas('subject', fn ($sq) => $sq->whereNull('school_id')->orWhere('school_id', $user->school_id));
                });
            } elseif (School::query()->exists()) {
                $query->whereRaw('1 = 0');

                return;
            } else {
                $query->whereNull('school_id')
                    ->where(function ($q) {
                        $q->whereDoesntHave('subject')
                            ->orWhereHas('subject', fn ($sq) => $sq->whereNull('school_id'));
                    });
            }
        }

        if ($this->isCbtAdmin($user)) {
            return;
        }

        $teacherId = $user->teacher?->id;
        $taughtSubjectIds = $teacherId
            ? TeachingAssignment::where('teacher_id', $teacherId)->pluck('subject_id')->unique()->values()->all()
            : [];

        $query->where(function ($q) use ($user, $taughtSubjectIds) {
            $q->where('owner_id', $user->id);
            if (! empty($taughtSubjectIds)) {
                $q->orWhereIn('subject_id', $taughtSubjectIds);
            }
        });
    }

    /**
     * Memastikan konsistensi school_id bank soal, mata pelajaran, akun user, dan profil guru.
     */
    public function assertBankSchoolIntegrity(QuestionBank $bank, User $user, ?Teacher $teacher = null): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }

        if (empty($user->school_id) && School::query()->exists()) {
            throw new HttpException(403, 'Akses ditolak: Akun Anda belum memiliki cakupan sekolah.');
        }

        $bank->loadMissing('subject:id,school_id');

        if (! empty($bank->school_id) && ! empty($bank->subject?->school_id) && (string) $bank->school_id !== (string) $bank->subject->school_id) {
            throw new HttpException(403, 'Akses ditolak: Relasi sekolah antara bank soal dan mata pelajaran tidak konsisten.');
        }

        $effectiveSchoolId = $bank->school_id ?: $bank->subject?->school_id;

        if (! empty($effectiveSchoolId) && (string) $user->school_id !== (string) $effectiveSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Bank soal berada di luar sekolah penugasan Anda.');
        }

        if ($teacher && ! empty($user->school_id) && ! empty($teacher->school_id) && (string) $user->school_id !== (string) $teacher->school_id) {
            throw new HttpException(403, 'Akses ditolak: Profil guru tidak sesuai dengan sekolah penugasan Anda.');
        }

        if ($teacher && ! empty($effectiveSchoolId) && ! empty($teacher->school_id) && (string) $teacher->school_id !== (string) $effectiveSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Bank soal berada di luar sekolah profil guru Anda.');
        }
    }

    /**
     * Otorisasi terpusat untuk akses portal guru terhadap bank soal (menutup jalur tulis non-pemilik dan lintas sekolah).
     */
    public function authorizeTeacherPortalBankAccess(
        QuestionBank $bank,
        User $user,
        Teacher $teacher,
        bool $requireWriteOwnership = true,
        bool $requireTeachingSubject = true,
        ?string $expectedSubjectId = null
    ): void {
        if ($user->hasRole('super_admin')) {
            return;
        }

        $this->assertBankSchoolIntegrity($bank, $user, $teacher);

        if ($expectedSubjectId !== null && (string) $bank->subject_id !== (string) $expectedSubjectId) {
            throw new HttpException(403, 'Akses ditolak: Bank soal tidak sesuai dengan mata pelajaran yang dipilih.');
        }

        $isOwner = (string) $bank->owner_id === (string) $user->id;
        if ($requireWriteOwnership && ! $isOwner) {
            throw new HttpException(403, 'Akses ditolak: Anda bukan pemilik bank soal ini.');
        }

        $teachesSubject = TeachingAssignment::where('teacher_id', $teacher->id)
            ->where('subject_id', $bank->subject_id)
            ->exists();

        if ($requireTeachingSubject && ! $teachesSubject) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki penugasan mengajar untuk mata pelajaran bank soal ini.');
        }

        if (! $isOwner && ! $teachesSubject) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang pada bank soal ini.');
        }
    }

    /**
     * SEC-CBT-09: Verifikasi hak akses guru/operator terhadap bank soal (izin cbt.bank.write, cakupan sekolah, & kepemilikan).
     */
    protected function verifyBankAccess(QuestionBank $bank, User $user, bool $requireWriteOwnership = false, bool $allowCliImport = false): void
    {
        if (! $allowCliImport) {
            $this->assertCanAccessBankScope($user);
        }
        $this->assertBankSchoolIntegrity($bank, $user, $user->teacher);

        // P1-11: Hanya role administratif/operator CBT yang boleh akses global; cbt.exam.manage milik guru tidak bypass kepemilikan
        if ($this->isCbtAdmin($user)) {
            return;
        }

        if ((string) $bank->owner_id === (string) $user->id) {
            return;
        }

        if (! $requireWriteOwnership && $user->teacher) {
            $teachesSubject = TeachingAssignment::where('teacher_id', $user->teacher->id)
                ->where('subject_id', $bank->subject_id)
                ->exists();
            if ($teachesSubject) {
                return;
            }
        }

        throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang atas bank soal ini.');
    }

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
