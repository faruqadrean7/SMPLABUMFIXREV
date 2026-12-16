<?php

namespace App\Services\Facilities;

use App\Models\AuditLog;
use App\Models\LibraryBook;
use App\Models\LibraryCategory;
use App\Models\LibraryEbook;
use App\Models\LibraryLoanRequest;
use App\Models\LibraryMember;
use App\Models\Loan;
use App\Models\Student;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class LibraryWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data perpustakaan tidak ditemukan untuk sekolah Anda.');
        }
    }

    private function assertSafeEbookUrl(?string $url): void
    {
        if ($url === null || trim($url) === '') {
            return;
        }

        $trimmed = trim($url);
        if (! preg_match('/^(https?:\/\/|\/)/i', $trimmed)) {
            throw new HttpException(422, 'URL berkas e-book harus diawali https://, http://, atau path lokal /.');
        }
    }

    public function listCategories(User $user, ?string $search = null): array
    {
        $schoolId = $this->schoolScope($user);

        $categories = LibraryCategory::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(ddc_code) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(name) LIKE ?', [$term]);
                });
            })
            ->orderBy('ddc_code')
            ->get();

        $bookStats = LibraryBook::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->selectRaw('LOWER(COALESCE(category, \'\')) as category_key, COUNT(*) as books_count, SUM(stock) as total_copies')
            ->groupBy(DB::raw('LOWER(COALESCE(category, \'\'))'))
            ->get()
            ->keyBy('category_key');

        return $categories->map(function (LibraryCategory $cat) use ($bookStats) {
            $key = strtolower(trim($cat->name));
            $stat = $bookStats->get($key);

            return array_merge($cat->toArray(), [
                'books_count' => (int) ($stat->books_count ?? 0),
                'total_copies' => (int) ($stat->total_copies ?? 0),
            ]);
        })->values()->all();
    }

    public function createCategory(User $user, array $data, Request $request): LibraryCategory
    {
        $item = LibraryCategory::create([
            'school_id' => $user->school_id,
            'ddc_code' => trim($data['ddc_code']),
            'name' => trim($data['name']),
            'description' => $data['description'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'library.category.created', 'LibraryCategory', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateCategory(User $user, string $id, array $data, Request $request): LibraryCategory
    {
        $item = LibraryCategory::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $old = $item->toArray();
        $item->update([
            'ddc_code' => isset($data['ddc_code']) ? trim($data['ddc_code']) : $item->ddc_code,
            'name' => isset($data['name']) ? trim($data['name']) : $item->name,
            'description' => array_key_exists('description', $data) ? $data['description'] : $item->description,
        ]);

        $fresh = $item->fresh();
        $this->logAudit($user->id, 'library.category.updated', 'LibraryCategory', $item->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteCategory(User $user, string $id, Request $request): void
    {
        $item = LibraryCategory::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $old = $item->toArray();
        $item->delete();

        $this->logAudit($user->id, 'library.category.deleted', 'LibraryCategory', $id, $old, null, $request);
    }

    public function listMembers(User $user, ?string $search = null, ?string $memberType = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        $paginator = LibraryMember::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($memberType, fn ($q, string $type) => $q->where('member_type', $type))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(member_no) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(full_name) LIKE ?', [$term]);
                });
            })
            ->orderBy('full_name')
            ->paginate(20);

        $studentIds = $paginator->getCollection()->pluck('student_id')->filter()->unique()->values();
        $students = $studentIds->isEmpty()
            ? collect()
            : Student::with('activeClasses:id,name')->whereIn('id', $studentIds)->get()->keyBy('id');

        $userIds = $students->pluck('user_id')->filter()->unique()->values();
        $activeLoansByBorrower = $userIds->isEmpty()
            ? collect()
            : Loan::query()
                ->whereIn('borrower_id', $userIds)
                ->where('status', 'dipinjam')
                ->selectRaw('borrower_id, COUNT(*) as cnt')
                ->groupBy('borrower_id')
                ->pluck('cnt', 'borrower_id');

        $paginator->getCollection()->transform(function (LibraryMember $member) use ($students, $activeLoansByBorrower) {
            $student = $member->student_id ? $students->get($member->student_id) : null;
            $member->setAttribute('class_name', $student?->activeClasses->first()?->name);
            $member->setAttribute('user_id', $student?->user_id);
            $member->setAttribute('active_loans_count', $student?->user_id ? (int) ($activeLoansByBorrower[$student->user_id] ?? 0) : 0);

            return $member;
        });

        return $paginator;
    }

    public function createMember(User $user, array $data, Request $request): LibraryMember
    {
        $schoolId = $this->schoolScope($user);
        $student = null;

        if (! empty($data['student_id'])) {
            $student = Student::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->find($data['student_id']);

            if (! $student) {
                throw new HttpException(404, 'Siswa tidak ditemukan di sekolah Anda.');
            }

            if (LibraryMember::query()->where('student_id', $student->id)->exists()) {
                throw new HttpException(422, 'Siswa ini sudah terdaftar sebagai anggota perpustakaan.');
            }
        }

        $item = LibraryMember::create([
            'school_id' => $student?->school_id ?? $user->school_id,
            'member_no' => 'LIB-'.date('Y').'-'.strtoupper(Str::random(5)),
            'student_id' => $student?->id,
            'full_name' => trim($data['full_name'] ?: ($student?->full_name ?? '')),
            'member_type' => $data['member_type'] ?? 'siswa',
            'status' => 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'library.member.created', 'LibraryMember', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateMember(User $user, string $id, array $data, Request $request): LibraryMember
    {
        $member = LibraryMember::findOrFail($id);
        $this->assertSameSchool($user, $member->school_id);

        $old = $member->toArray();
        $member->update([
            'full_name' => isset($data['full_name']) ? trim($data['full_name']) : $member->full_name,
            'member_type' => $data['member_type'] ?? $member->member_type,
            'status' => $data['status'] ?? $member->status,
        ]);

        $fresh = $member->fresh();
        $this->logAudit($user->id, 'library.member.updated', 'LibraryMember', $member->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteMember(User $user, string $id, Request $request): void
    {
        $member = LibraryMember::findOrFail($id);
        $this->assertSameSchool($user, $member->school_id);

        $old = $member->toArray();
        $member->delete();

        $this->logAudit($user->id, 'library.member.deleted', 'LibraryMember', $id, $old, null, $request);
    }

    public function listEbooks(User $user, ?string $search = null, ?string $category = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return LibraryEbook::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($category, fn ($q, string $cat) => $q->whereRaw('LOWER(category) = ?', [strtolower($cat)]))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(title) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(author, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(category) LIKE ?', [$term]);
                });
            })
            ->orderBy('title')
            ->paginate(20);
    }

    public function createEbook(User $user, array $data, Request $request): LibraryEbook
    {
        $this->assertSafeEbookUrl($data['file_url'] ?? null);

        $item = LibraryEbook::create([
            'school_id' => $user->school_id,
            'title' => trim($data['title']),
            'author' => $data['author'] ?? null,
            'category' => $data['category'] ?? 'Umum',
            'file_url' => $data['file_url'] ?? null,
            'status' => 'aktif',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'library.ebook.created', 'LibraryEbook', $item->id, null, $item->toArray(), $request);

        return $item;
    }

    public function updateEbook(User $user, string $id, array $data, Request $request): LibraryEbook
    {
        $ebook = LibraryEbook::findOrFail($id);
        $this->assertSameSchool($user, $ebook->school_id);

        if (array_key_exists('file_url', $data)) {
            $this->assertSafeEbookUrl($data['file_url']);
        }

        $old = $ebook->toArray();
        $ebook->update([
            'title' => isset($data['title']) ? trim($data['title']) : $ebook->title,
            'author' => array_key_exists('author', $data) ? $data['author'] : $ebook->author,
            'category' => $data['category'] ?? $ebook->category,
            'file_url' => array_key_exists('file_url', $data) ? $data['file_url'] : $ebook->file_url,
            'status' => $data['status'] ?? $ebook->status,
        ]);

        $fresh = $ebook->fresh();
        $this->logAudit($user->id, 'library.ebook.updated', 'LibraryEbook', $ebook->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteEbook(User $user, string $id, Request $request): void
    {
        $ebook = LibraryEbook::findOrFail($id);
        $this->assertSameSchool($user, $ebook->school_id);

        $old = $ebook->toArray();
        $ebook->delete();

        $this->logAudit($user->id, 'library.ebook.deleted', 'LibraryEbook', $id, $old, null, $request);
    }

    public function recordEbookRead(User $user, string $id, Request $request): LibraryEbook
    {
        $ebook = LibraryEbook::findOrFail($id);
        $this->assertSameSchool($user, $ebook->school_id);

        if ($ebook->status !== 'aktif') {
            throw new HttpException(422, 'E-book sedang diarsipkan dan tidak dapat dibuka.');
        }

        $ebook->increment('read_count');
        $fresh = $ebook->fresh();
        $this->logAudit($user->id, 'library.ebook.read', 'LibraryEbook', $ebook->id, null, ['read_count' => $fresh?->read_count], $request);

        return $fresh;
    }

    public function listBooksForCirculation(User $user, ?string $search = null): array
    {
        $schoolId = $this->schoolScope($user);

        return LibraryBook::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(title) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(isbn, \'\')) LIKE ?', [$term]);
                });
            })
            ->orderBy('title')
            ->limit(100)
            ->get()
            ->map(fn (LibraryBook $b) => [
                'id' => $b->id,
                'title' => $b->title,
                'author' => $b->author,
                'isbn' => $b->isbn,
                'category' => $b->category,
                'book_type' => $b->book_type,
                'stock' => $b->stock,
                'available_stock' => $b->available_stock,
            ])
            ->values()
            ->all();
    }

    public function listBorrowersForLookup(User $user, ?string $search = null): array
    {
        $schoolId = $this->schoolScope($user);

        $users = User::query()
            ->with(['student.activeClasses:id,name'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('status', 'active')
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(username) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(email) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
            ->orderBy('username')
            ->limit(80)
            ->get()
            ->map(fn (User $u) => [
                'user_id' => $u->id,
                'student_id' => $u->student?->id,
                'full_name' => $u->student?->full_name ?: $u->username,
                'username' => $u->username,
                'class_name' => $u->student?->activeClasses->first()?->name,
            ])
            ->values()
            ->all();

        $students = Student::query()
            ->with('activeClasses:id,name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('full_name')
            ->limit(80)
            ->get()
            ->map(fn (Student $s) => [
                'student_id' => $s->id,
                'user_id' => $s->user_id,
                'full_name' => $s->full_name,
                'nis' => $s->nis,
                'class_name' => $s->activeClasses->first()?->name,
            ])
            ->values()
            ->all();

        return [
            'users' => $users,
            'students' => $students,
        ];
    }

    public function listLoanHistory(
        User $user,
        bool $finesOnly = false,
        bool $activeOnly = false,
        ?string $search = null,
        ?string $status = null
    ) {
        $schoolId = $this->schoolScope($user);

        return Loan::with(['book:id,school_id,title,isbn', 'borrower:id,username,email'])
            ->whereHas('book', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)))
            ->when($finesOnly, fn ($q) => $q->where('fine_amount', '>', 0))
            ->when($activeOnly, fn ($q) => $q->where('status', 'dipinjam'))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereHas('book', fn ($bq) => $bq->whereRaw('LOWER(title) LIKE ?', [$term])->orWhereRaw('LOWER(COALESCE(isbn, \'\')) LIKE ?', [$term]))
                        ->orWhereHas('borrower', fn ($uq) => $uq->whereRaw('LOWER(username) LIKE ?', [$term]));
                });
            })
            ->orderByDesc('loan_date')
            ->limit(150)
            ->get()
            ->map(function (Loan $loan) {
                $dueDate = Carbon::parse($loan->due_date);
                $compareDate = $loan->returned_at ? Carbon::parse($loan->returned_at) : Carbon::today();
                $daysLate = $compareDate->greaterThan($dueDate) ? $dueDate->diffInDays($compareDate) : 0;

                return array_merge($loan->toArray(), [
                    'days_late' => (int) $daysLate,
                ]);
            })
            ->values()
            ->all();
    }

    public function createWorkspaceLoan(User $user, array $data, Request $request): Loan
    {
        $schoolId = $this->schoolScope($user);

        return DB::transaction(function () use ($user, $schoolId, $data, $request) {
            $book = LibraryBook::lockForUpdate()->findOrFail($data['book_id']);
            $this->assertSameSchool($user, $book->school_id);

            $borrower = User::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->find($data['borrower_id']);

            if (! $borrower) {
                throw new HttpException(404, 'Peminjam tidak ditemukan di sekolah Anda.');
            }

            $existingActive = Loan::where('book_id', $book->id)
                ->where('borrower_id', $borrower->id)
                ->where('status', 'dipinjam')
                ->lockForUpdate()
                ->exists();

            if ($existingActive) {
                throw new HttpException(422, 'Peminjam masih memiliki pinjaman aktif untuk buku ini.');
            }

            if ($book->book_type === 'fisik' && $book->available_stock <= 0) {
                throw new HttpException(422, 'Stok buku tidak mencukupi untuk dipinjam.');
            }

            $loanDate = ! empty($data['loan_date']) ? Carbon::parse($data['loan_date']) : Carbon::today();
            $dueDate = Carbon::parse($data['due_date']);
            if ($dueDate->lt($loanDate)) {
                throw new HttpException(422, 'Tanggal jatuh tempo tidak boleh lebih awal dari tanggal pinjam.');
            }

            $loan = Loan::create([
                'book_id' => $book->id,
                'borrower_id' => $borrower->id,
                'loan_date' => $loanDate->toDateString(),
                'due_date' => $dueDate->toDateString(),
                'status' => 'dipinjam',
                'fine_amount' => 0,
                'fine_paid' => false,
                'notes' => $data['notes'] ?? null,
            ]);

            $this->logAudit($user->id, 'library.loan.created', 'Loan', $loan->id, null, $loan->toArray(), $request);

            return $loan->fresh(['book:id,title,isbn', 'borrower:id,username,email']);
        });
    }

    public function listLoanRequests(User $user, ?string $status = null, ?string $search = null): array
    {
        $schoolId = $this->schoolScope($user);

        return LibraryLoanRequest::with(['book:id,school_id,title,isbn,book_type', 'student:id,user_id,full_name,nis'])
            ->when($schoolId, fn ($q) => $q->where(fn ($sub) => $sub->where('school_id', $schoolId)->orWhereNull('school_id')))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereHas('book', fn ($bq) => $bq->whereRaw('LOWER(title) LIKE ?', [$term]))
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term])->orWhereRaw('LOWER(nis) LIKE ?', [$term]));
                });
            })
            ->orderByRaw("CASE WHEN status = 'menunggu' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn (LibraryLoanRequest $req) => [
                'id' => $req->id,
                'book_id' => $req->book_id,
                'student_id' => $req->student_id,
                'status' => $req->status,
                'notes' => $req->notes,
                'created_at' => $req->created_at?->toIso8601String(),
                'book' => $req->book ? [
                    'id' => $req->book->id,
                    'title' => $req->book->title,
                    'isbn' => $req->book->isbn,
                ] : null,
                'student' => $req->student ? [
                    'id' => $req->student->id,
                    'user_id' => $req->student->user_id,
                    'full_name' => $req->student->full_name,
                    'nis' => $req->student->nis,
                ] : null,
            ])
            ->values()
            ->all();
    }

    public function decideLoanRequest(User $user, string $id, array $data, Request $request): array
    {
        return DB::transaction(function () use ($user, $id, $data, $request) {
            $reqItem = LibraryLoanRequest::with(['book', 'student'])->lockForUpdate()->findOrFail($id);
            $this->assertSameSchool($user, $reqItem->school_id ?? $reqItem->book?->school_id);

            if ($reqItem->status !== 'menunggu') {
                throw new HttpException(422, 'Pengajuan peminjaman ini sudah diproses sebelumnya.');
            }

            $decision = $data['decision'];
            $oldData = $reqItem->toArray();
            $createdLoan = null;

            if ($decision === 'disetujui') {
                $borrowerUserId = $reqItem->student?->user_id;
                if (! $borrowerUserId) {
                    throw new HttpException(422, 'Akun pengguna siswa pemohon tidak ditemukan.');
                }

                $dueDate = ! empty($data['due_date']) ? $data['due_date'] : Carbon::today()->addDays(7)->toDateString();
                $createdLoan = $this->createWorkspaceLoan($user, [
                    'book_id' => $reqItem->book_id,
                    'borrower_id' => $borrowerUserId,
                    'loan_date' => Carbon::today()->toDateString(),
                    'due_date' => $dueDate,
                    'notes' => $data['notes'] ?? $reqItem->notes,
                ], $request);
            }

            $reqItem->status = $decision;
            if (array_key_exists('notes', $data) && $data['notes'] !== null) {
                $reqItem->notes = $data['notes'];
            }
            $reqItem->save();

            $this->logAudit($user->id, 'library.loan_request.'.$decision, 'LibraryLoanRequest', $reqItem->id, $oldData, $reqItem->toArray(), $request);

            return [
                'request' => $reqItem->fresh(['book:id,title,isbn', 'student:id,full_name,nis']),
                'loan' => $createdLoan,
            ];
        });
    }

    public function returnWorkspaceLoan(User $user, string $id, array $data, Request $request): Loan
    {
        return DB::transaction(function () use ($user, $id, $data, $request) {
            $loan = Loan::with('book')->lockForUpdate()->findOrFail($id);
            $this->assertSameSchool($user, $loan->book?->school_id);

            if ($loan->status === 'dikembalikan') {
                throw new HttpException(422, 'Buku ini sudah dikembalikan sebelumnya.');
            }

            $old = $loan->toArray();
            $returnedAt = ! empty($data['returned_at']) ? Carbon::parse($data['returned_at']) : Carbon::today();
            $dueDate = Carbon::parse($loan->due_date);

            $fineAmount = 0;
            if ($returnedAt->greaterThan($dueDate)) {
                $daysLate = $dueDate->diffInDays($returnedAt);
                if ($daysLate > 0) {
                    $fineAmount = (int) ($daysLate * 1000);
                }
            }

            $finePaid = isset($data['fine_paid']) ? (bool) $data['fine_paid'] : ($fineAmount === 0);

            $loan->update([
                'returned_at' => $returnedAt->toDateString(),
                'status' => 'dikembalikan',
                'fine_amount' => $fineAmount,
                'fine_paid' => $finePaid,
                'notes' => $data['notes'] ?? $loan->notes,
            ]);

            $fresh = $loan->fresh(['book:id,title,isbn', 'borrower:id,username,email']);
            $this->logAudit($user->id, 'library.loan.returned', 'Loan', $loan->id, $old, $fresh?->toArray(), $request);

            return $fresh;
        });
    }

    public function payLoanFine(User $user, string $id, Request $request): Loan
    {
        $loan = Loan::with('book')->findOrFail($id);
        $this->assertSameSchool($user, $loan->book?->school_id);

        if ($loan->fine_amount <= 0) {
            throw new HttpException(422, 'Transaksi ini tidak memiliki denda keterlambatan.');
        }
        if ($loan->fine_paid) {
            throw new HttpException(422, 'Denda pada transaksi ini sudah dilunasi.');
        }

        $old = $loan->toArray();
        $loan->update(['fine_paid' => true]);

        $fresh = $loan->fresh(['book:id,title,isbn', 'borrower:id,username,email']);
        $this->logAudit($user->id, 'library.fine.paid', 'Loan', $loan->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function getLiteracyReport(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $loansBase = Loan::query()->whereHas('book', fn ($q) => $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId)));

        $topBooks = LibraryBook::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->withCount('loans')
            ->orderByDesc('loans_count')
            ->limit(5)
            ->get(['id', 'title', 'author', 'category'])
            ->map(fn (LibraryBook $b) => [
                'id' => $b->id,
                'title' => $b->title,
                'author' => $b->author,
                'category' => $b->category,
                'loans_count' => (int) $b->loans_count,
            ])
            ->values()
            ->all();

        $totalReads = (int) LibraryEbook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->sum('read_count');
        $totalLoans = (int) (clone $loansBase)->count();
        $unpaidFines = (int) (clone $loansBase)->where('fine_amount', '>', 0)->where('fine_paid', false)->sum('fine_amount');

        $currentPeriod = now()->format('Y-m');
        $monthlyLoansCount = (clone $loansBase)
            ->whereBetween('loan_date', [now()->startOfMonth()->toDateString(), now()->endOfMonth()->toDateString()])
            ->count();

        $periodRows = [
            [
                'period' => $currentPeriod,
                'total_visits' => $totalReads + $monthlyLoansCount,
                'total_loans' => $monthlyLoansCount,
                'top_book_title' => $topBooks[0]['title'] ?? '-',
            ],
        ];

        return [
            'books_total' => LibraryBook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'categories_total' => LibraryCategory::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'members_total' => LibraryMember::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'ebooks_total' => LibraryEbook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'ebooks_reads_total' => $totalReads,
            'loans_total' => $totalLoans,
            'loans_overdue' => (clone $loansBase)->where('status', 'dipinjam')->whereNull('returned_at')->where('due_date', '<', now())->count(),
            'unpaid_fines_total' => $unpaidFines,
            'top_books' => $topBooks,
            'period_rows' => $periodRows,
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
