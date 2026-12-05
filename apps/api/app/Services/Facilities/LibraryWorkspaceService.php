<?php

namespace App\Services\Facilities;

use App\Models\AuditLog;
use App\Models\LibraryBook;
use App\Models\LibraryCategory;
use App\Models\LibraryEbook;
use App\Models\LibraryMember;
use App\Models\Loan;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class LibraryWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listCategories(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return LibraryCategory::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('ddc_code')
            ->get();
    }

    public function createCategory(User $user, array $data, Request $request): LibraryCategory
    {
        $item = LibraryCategory::create([
            'school_id' => $user->school_id,
            'ddc_code' => $data['ddc_code'],
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'library.category.created', 'LibraryCategory', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listMembers(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return LibraryMember::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('full_name')
            ->paginate(20);
    }

    public function createMember(User $user, array $data, Request $request): LibraryMember
    {
        $item = LibraryMember::create([
            'school_id' => $user->school_id,
            'member_no' => 'LIB-'.date('Y').'-'.strtoupper(Str::random(5)),
            'student_id' => $data['student_id'] ?? null,
            'full_name' => $data['full_name'],
            'member_type' => $data['member_type'] ?? 'siswa',
            'status' => 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'library.member.created', 'LibraryMember', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listEbooks(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return LibraryEbook::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('title')
            ->paginate(20);
    }

    public function createEbook(User $user, array $data, Request $request): LibraryEbook
    {
        $item = LibraryEbook::create([
            'school_id' => $user->school_id,
            'title' => $data['title'],
            'author' => $data['author'] ?? null,
            'category' => $data['category'] ?? 'Umum',
            'file_url' => $data['file_url'] ?? null,
            'status' => 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'library.ebook.created', 'LibraryEbook', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function listLoanHistory(User $user, bool $finesOnly = false)
    {
        $schoolId = $this->schoolScope($user);

        return Loan::with(['book:id,title,isbn', 'borrower:id,username,email'])
            ->whereHas('book', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
            ->when($finesOnly, fn ($q) => $q->where('fine_amount', '>', 0))
            ->orderByDesc('borrowed_at')
            ->limit(100)
            ->get();
    }

    public function getLiteracyReport(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        return [
            'books_total' => LibraryBook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'categories_total' => LibraryCategory::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'members_total' => LibraryMember::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'ebooks_total' => LibraryEbook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'loans_total' => Loan::query()->whereHas('book', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))->count(),
            'loans_overdue' => Loan::query()->whereHas('book', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))->whereNull('returned_at')->where('due_date', '<', now())->count(),
        ];
    }

    private function logAudit(?string $actorId, string $action, string $entity, ?string $entityId, ?array $oldValue, ?array $newValue, Request $request): void
    {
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
