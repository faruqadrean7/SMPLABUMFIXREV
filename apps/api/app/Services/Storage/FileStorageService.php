<?php

namespace App\Services\Storage;

use App\Models\ActivityDocument;
use App\Models\Announcement;
use App\Models\Applicant;
use App\Models\ApplicantDocument;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\Download;
use App\Models\Extracurricular;
use App\Models\ExtracurricularMember;
use App\Models\File;
use App\Models\Guardian;
use App\Models\LearningMaterial;
use App\Models\LeaveRequest;
use App\Models\LibraryBook;
use App\Models\Partnership;
use App\Models\Payment;
use App\Models\ProgramMaterial;
use App\Models\ProgramTask;
use App\Models\ProgramTaskSubmission;
use App\Models\ProgressReport;
use App\Models\ReportCard;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\StaffAttendance;
use App\Models\Student;
use App\Models\StudentPoint;
use App\Models\Teacher;
use App\Models\TeacherSalarySlip;
use App\Models\TeachingAssignment;
use App\Models\TeachingMaterial;
use App\Models\Ticket;
use App\Models\TicketEvent;
use App\Models\Trip;
use App\Models\TuDocument;
use App\Models\TuLetter;
use App\Models\TuServiceRequest;
use App\Models\User;
use App\Services\ProgramKhususService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpException;

class FileStorageService
{
    /**
     * BE-FILE-01: Presign Upload URL & Metadata Token.
     */
    public function presignUpload(array $data, User $user): array
    {
        $filename = $data['filename'];
        $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        $visibility = $data['visibility'] ?? 'privat';
        $bucket = $data['bucket'] ?? ($visibility === 'publik' ? 'public' : 'private');

        // Sanitize & randomize file name (09_SECURITY_PRIVACY: nama berkas diacak)
        $randomFileName = Str::uuid()->toString().($ext ? '.'.$ext : '');
        $now = Carbon::now();
        $objectKey = "{$bucket}/{$now->year}/{$now->format('m')}/{$randomFileName}";

        $token = (string) Str::uuid();
        $ttlSeconds = 900; // 15 menit
        $expiresAt = Carbon::now()->addSeconds($ttlSeconds);

        $cacheData = [
            'token' => $token,
            'school_id' => $user->school_id ?? null,
            'owner_id' => $user->id,
            'owner_type' => 'User',
            'bucket' => $bucket,
            'object_key' => $objectKey,
            'mime_type' => $data['mime_type'],
            'size_bytes' => (int) $data['size_bytes'],
            'visibility' => $visibility,
            'filename' => $filename,
            'purpose' => $data['purpose'] ?? null,
            'uploaded' => false,
            'expires_at' => $expiresAt->toIso8601String(),
        ];

        Cache::put('file_presign:'.$token, $cacheData, $ttlSeconds);

        // Generate temporary upload URL
        $uploadUrl = URL::temporarySignedRoute(
            'files.upload.signed',
            $expiresAt,
            ['token' => $token]
        );

        return [
            'token' => $token,
            'upload_url' => $uploadUrl,
            'method' => 'POST',
            'bucket' => $bucket,
            'object_key' => $objectKey,
            'visibility' => $visibility,
            'mime_type' => $data['mime_type'],
            'size_bytes' => (int) $data['size_bytes'],
            'expires_at' => $cacheData['expires_at'],
            'ttl_seconds' => $ttlSeconds,
        ];
    }

    /**
     * BE-FILE-01: Direct upload target for signed URL uploads.
     * Wajib memverifikasi tanda tangan URL (hasValidSignature) dan magic bytes konten fisik.
     */
    public function uploadSigned(string $token, Request $request): array
    {
        if (! $request->hasValidSignature()) {
            throw new HttpException(403, 'Tautan unggahan bertanda tangan tidak valid atau sudah kedaluwarsa.');
        }

        $cacheData = Cache::get('file_presign:'.$token);
        if (! $cacheData) {
            throw new HttpException(410, 'Sesi presign upload telah kedaluwarsa atau tidak valid.');
        }

        $content = null;
        $size = 0;

        if ($request->hasFile('file')) {
            $uploadedFile = $request->file('file');
            $content = file_get_contents($uploadedFile->getRealPath());
            $size = $content !== false ? strlen($content) : 0;
        } else {
            $content = $request->getContent();
            $size = strlen($content);
        }

        if (empty($content) || $size === 0) {
            throw new HttpException(400, 'Tidak ada konten berkas yang diunggah.');
        }

        // Check file size with slight tolerance for multipart headers if raw
        if ($size > ($cacheData['size_bytes'] * 1.1) + 1024) {
            throw new HttpException(422, 'Ukuran berkas melebihi batas yang disetujui saat presign.');
        }

        // Hard limit server-side for avatar (foto profil maks 2 MB)
        if (($cacheData['purpose'] ?? null) === 'avatar' && $size > 2097152) {
            throw new HttpException(422, 'Ukuran fisik berkas foto profil melebihi batas maksimum 2 MB.');
        }

        // Validasi magic bytes & MIME aktual konten fisik (anti-SVG/XSS/PHP/spoofing)
        $this->validateUploadedContentMagicBytes($content, (string) ($cacheData['mime_type'] ?? ''));

        $disk = $cacheData['visibility'] === 'publik' ? 'public' : 'local';
        Storage::disk($disk)->put($cacheData['object_key'], $content);

        $checksum = hash('sha256', $content);

        // Update cache state
        $cacheData['uploaded'] = true;
        $cacheData['actual_checksum'] = $checksum;
        $cacheData['actual_size'] = $size;
        Cache::put('file_presign:'.$token, $cacheData, 900);

        return [
            'message' => 'Berkas berhasil diunggah ke storage.',
            'token' => $token,
            'object_key' => $cacheData['object_key'],
            'checksum' => $checksum,
            'size_bytes' => $size,
        ];
    }

    /**
     * Validasi magic bytes & deteksi MIME aktual via finfo untuk mencegah upload berbahaya / spoofing.
     */
    protected function validateUploadedContentMagicBytes(string $content, string $declaredMime): void
    {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = strtolower((string) $finfo->buffer($content));
        $declared = strtolower(trim($declaredMime));

        $dangerousDetectedMimes = [
            'text/x-php',
            'application/x-httpd-php',
            'application/x-php',
            'text/html',
            'application/xhtml+xml',
            'image/svg+xml',
            'text/svg+xml',
            'application/javascript',
            'text/javascript',
            'application/x-dosexec',
            'application/x-executable',
            'application/x-sharedlib',
            'application/x-shellscript',
            'text/x-shellscript',
        ];

        if (in_array($detectedMime, $dangerousDetectedMimes, true)) {
            throw new HttpException(422, 'Konten berkas fisik terdeteksi sebagai format berbahaya dan ditolak demi keamanan.');
        }

        // Cek tanda tangan skrip/SVG tertanam pada awal konten
        $headSample = strtolower(substr($content, 0, 2048));
        if (str_contains($headSample, '<?php') || preg_match('/<\s*svg\b/i', $headSample) === 1 || preg_match('/<\s*script\b/i', $headSample) === 1) {
            throw new HttpException(422, 'Konten berkas mengandung skrip atau SVG berbahaya dan ditolak.');
        }

        // Validasi magic bytes spesifik untuk gambar & PDF yang dideklarasikan
        if ($declared === 'image/jpeg') {
            if (! str_starts_with($content, "\xFF\xD8\xFF")) {
                throw new HttpException(422, 'Konten berkas tidak sesuai dengan format gambar JPEG yang sah.');
            }
        } elseif ($declared === 'image/png') {
            if (! str_starts_with($content, "\x89PNG\r\n\x1a\n")) {
                throw new HttpException(422, 'Konten berkas tidak sesuai dengan format gambar PNG yang sah.');
            }
        } elseif ($declared === 'image/webp') {
            if (! (str_starts_with($content, 'RIFF') && substr($content, 8, 4) === 'WEBP')) {
                throw new HttpException(422, 'Konten berkas tidak sesuai dengan format gambar WebP yang sah.');
            }
        } elseif ($declared === 'image/gif') {
            if (! (str_starts_with($content, 'GIF87a') || str_starts_with($content, 'GIF89a'))) {
                throw new HttpException(422, 'Konten berkas tidak sesuai dengan format gambar GIF yang sah.');
            }
        } elseif ($declared === 'application/pdf') {
            if (! str_starts_with(ltrim($content), '%PDF-')) {
                throw new HttpException(422, 'Konten berkas tidak sesuai dengan format dokumen PDF yang sah.');
            }
        }
    }

    /**
     * BE-FILE-01: Konfirmasi Keberhasilan Upload Berkas.
     * Pemilik berkas (owner_id/owner_type) dikunci dari sesi presign server-side, bukan dari input klien.
     */
    public function confirmUpload(array $data, User $user): File
    {
        $token = $data['token'];
        $cacheData = Cache::get('file_presign:'.$token);

        if (! $cacheData) {
            throw new HttpException(422, 'Token presign upload tidak valid atau telah kedaluwarsa.');
        }

        if (! empty($cacheData['owner_id']) && (string) $cacheData['owner_id'] !== (string) $user->id) {
            throw new HttpException(403, 'Akses ditolak: Sesi presign upload ini bukan milik akun Anda.');
        }

        $disk = $cacheData['visibility'] === 'publik' ? 'public' : 'local';

        // Check if file exists in storage
        if (! Storage::disk($disk)->exists($cacheData['object_key'])) {
            throw new HttpException(422, 'Berkas fisik belum diunggah ke penyimpanan storage.');
        }

        // Keamanan P0-04: owner_id & owner_type dikunci dari sesi presign (abaikan spoofing input klien)
        $file = File::create([
            'school_id' => $cacheData['school_id'] ?? $user->school_id ?? null,
            'owner_id' => $cacheData['owner_id'] ?? $user->id,
            'owner_type' => $cacheData['owner_type'] ?? 'User',
            'bucket' => $cacheData['bucket'],
            'object_key' => $cacheData['object_key'],
            'mime_type' => $cacheData['mime_type'],
            'size_bytes' => $cacheData['actual_size'] ?? $cacheData['size_bytes'],
            'visibility' => $cacheData['visibility'],
            'checksum' => $data['checksum'] ?? $cacheData['actual_checksum'] ?? null,
        ]);

        Cache::forget('file_presign:'.$token);

        // Audit Log
        AuditLog::create([
            'school_id' => $user->school_id ?? null,
            'actor_id' => $user->id,
            'action' => 'FILE_UPLOAD_CONFIRMED',
            'entity' => 'files',
            'entity_id' => $file->id,
            'new_value' => [
                'bucket' => $file->bucket,
                'object_key' => $file->object_key,
                'visibility' => $file->visibility,
                'size_bytes' => $file->size_bytes,
            ],
            'ip' => request()->ip(),
            'user_agent' => request()->userAgent(),
        ]);

        return $file;
    }

    /**
     * BE-FILE-01: Mendapatkan Signed / Public Download URL Berumur Pendek (<= 5 menit).
     */
    public function getFileUrl(string $id, ?User $user, int $ttlSeconds = 300): array
    {
        $ttlSeconds = max(30, min($ttlSeconds, 300));
        $file = File::findOrFail($id);

        if ($file->visibility !== 'publik' && $file->visibility !== 'public') {
            if (! $user) {
                throw new HttpException(401, 'Unauthenticated');
            }

            $this->authorizeFileAccess($file, $user);

            // Generate short-lived signed download URL (default <= 5 menit per 09_SECURITY_PRIVACY)
            $signedUrl = URL::temporarySignedRoute(
                'files.download.signed',
                Carbon::now()->addSeconds($ttlSeconds),
                ['id' => $file->id, 'uid' => $user->id]
            );

            return [
                'id' => $file->id,
                'url' => $signedUrl,
                'visibility' => $file->visibility,
                'mime_type' => $file->mime_type,
                'size_bytes' => $file->size_bytes,
                'expires_at' => Carbon::now()->addSeconds($ttlSeconds)->toIso8601String(),
                'ttl_seconds' => $ttlSeconds,
            ];
        }

        // File Publik: dapat diakses langsung
        $publicUrl = Storage::disk('public')->url($file->object_key);

        return [
            'id' => $file->id,
            'url' => $publicUrl,
            'visibility' => $file->visibility,
            'mime_type' => $file->mime_type,
            'size_bytes' => $file->size_bytes,
            'expires_at' => null,
            'ttl_seconds' => null,
        ];
    }

    /**
     * BE-FILE-01: Download berkas via Signed URL.
     */
    public function downloadSigned(string $id, Request $request): StreamedResponse
    {
        if (! $request->hasValidSignature()) {
            throw new HttpException(403, 'Tautan unduhan bertanda tangan tidak valid atau sudah kedaluwarsa.');
        }

        $file = File::findOrFail($id);
        $disk = in_array($file->visibility, ['publik', 'public'], true) ? 'public' : 'local';

        if (! Storage::disk($disk)->exists($file->object_key)) {
            throw new HttpException(404, 'Berkas fisik tidak ditemukan di penyimpanan storage.');
        }

        $disposition = $request->query('disposition', 'inline');
        $filename = basename($file->object_key);

        // BE-GUEST-04 & P1-09: Catat audit_logs setiap kali berkas lampiran pengaduan diunduh/dibuka
        // dengan atribusi actor_id yang sah (user terautentikasi atau parameter uid bertanda tangan)
        if ($file->owner_type === 'complaint') {
            $rawSignedUid = $request->query('uid');
            $actorId = $request->user()?->id
                ?? (is_string($rawSignedUid) && Str::isUuid($rawSignedUid) ? $rawSignedUid : null);

            try {
                AuditLog::create([
                    'school_id' => $file->school_id,
                    'actor_id' => $actorId,
                    'action' => 'complaint.attachment.downloaded',
                    'entity' => 'File',
                    'entity_id' => $file->id,
                    'new_value' => [
                        'complaint_id' => $file->owner_id,
                        'mime_type' => $file->mime_type,
                    ],
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $safeInlineMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
        $resolvedDisposition = ($disposition === 'attachment' || ! in_array(strtolower((string) $file->mime_type), $safeInlineMimes, true))
            ? 'attachment'
            : 'inline';

        return Storage::disk($disk)->response($file->object_key, $filename, [
            'Content-Type' => $file->mime_type,
            'Content-Disposition' => $resolvedDisposition.'; filename="'.$filename.'"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Anti-IDOR Authorization Check for Private Files.
     */
    protected function authorizeFileAccess(File $file, User $user): void
    {
        // BE-GUEST-04: Berkas lampiran pengaduan bersifat SANGAT SENSITIF
        if ($file->owner_type === 'complaint' || $file->owner_type === 'complaint_pending') {
            if ($user->hasRole('super_admin')) {
                return;
            }
            if (($user->hasRole(['principal', 'counselor']) || $user->hasPermission('complaint.read') || $user->hasPermission('complaint.manage'))
                && $this->matchesUserSchool($user, $file->school_id)) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses lampiran pengaduan ini.');
        }

        if ($user->hasRole('super_admin')) {
            return;
        }

        if (! $this->matchesUserSchool($user, $file->school_id) || ! $this->linkedEntitiesMatchUserSchool($file, $user)) {
            throw new HttpException(403, 'Akses ditolak: Berkas berada di luar sekolah penugasan Anda.');
        }

        // 1. Admin TU / Principal / File Manager (dibatasi pada school_id pengguna & relasi entitas)
        if ($user->hasRole(['admin', 'principal']) || $user->hasPermission('file.manage')) {
            if ($this->linkedEntitiesMatchUserSchool($file, $user)) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Relasi berkas berada di luar sekolah penugasan Anda.');
        }

        // 2. Pemilik berkas langsung
        if ($file->owner_id && (string) $file->owner_id === (string) $user->id) {
            return;
        }

        // 3. Berkas Slip Gaji Guru/Staf (sangat sensitif: hanya pemilik slip atau bendahara/HR)
        $salarySlip = TeacherSalarySlip::with('teacher')->where('file_id', $file->id)->first();
        if ($salarySlip) {
            if ($salarySlip->teacher && (string) $salarySlip->teacher->user_id === (string) $user->id) {
                return;
            }
            if ($user->hasRole(['bendahara', 'treasurer', 'admin_tu']) || $user->hasPermission('master.teacher.manage') || $user->hasPermission('finance.report.view')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses slip gaji ini.');
        }

        // 4. Berkas Pendaftar PPDB (KK/Akta/Ijazah: hanya pendaftar pemilik atau panitia PPDB)
        $applicantDoc = ApplicantDocument::with('applicant')->where('file_id', $file->id)->first();
        if ($applicantDoc || $file->owner_type === 'Applicant') {
            $applicant = $applicantDoc?->applicant ?? ($file->owner_id ? Applicant::find($file->owner_id) : null);
            if ($applicant && (string) $applicant->user_id === (string) $user->id) {
                return;
            }
            if ($user->hasRole('ppdb_committee') || $user->hasPermission('ppdb.applicant.read') || $user->hasPermission('ppdb.applicant.verify')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses dokumen PPDB ini.');
        }

        // 5. Bukti Pembayaran Keuangan (hanya bendahara/admin keuangan, pengaju, siswa pemilik tagihan, atau walinya)
        $payment = Payment::with('invoice.student')->where('proof_file_id', $file->id)->first();
        if ($payment) {
            if ($user->hasRole(['bendahara', 'treasurer']) || $user->hasPermission('finance.payment.verify') || $user->hasPermission('finance.invoice.manage') || $user->hasPermission('finance.report.view')) {
                return;
            }
            if ($payment->submitted_by && (string) $payment->submitted_by === (string) $user->id) {
                return;
            }
            $invoiceStudent = $payment->invoice?->student;
            if ($invoiceStudent) {
                if ((string) $invoiceStudent->user_id === (string) $user->id) {
                    return;
                }
                if ($user->hasRole('guardian')) {
                    $guardian = Guardian::where('user_id', $user->id)->first();
                    if ($guardian && $guardian->students()->where('students.id', $invoiceStudent->id)->exists()) {
                        return;
                    }
                }
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses bukti pembayaran ini.');
        }

        // 6. Foto Presensi Staf (hanya pemilik atau admin TU/HR)
        $staffAtt = StaffAttendance::where('photo_file_id', $file->id)->first();
        if ($staffAtt) {
            if ((string) $staffAtt->user_id === (string) $user->id) {
                return;
            }
            if ($user->hasRole('admin_tu') || $user->hasPermission('master.teacher.manage') || $user->hasPermission('academic.schedule.manage')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses berkas presensi staf ini.');
        }

        // 7. FIX-GURU-07: Berkas milik / terkait siswa (perizinan, tugas, rapor, poin, program khusus)
        $studentId = null;
        if ($file->owner_type === 'Student' || $file->bucket === 'leave-attachments') {
            $studentId = $file->owner_id;
        }
        if (! $studentId) {
            $studentId = LeaveRequest::where('attachment_file_id', $file->id)->value('student_id')
                ?? AssignmentSubmission::where('file_id', $file->id)->value('student_id')
                ?? ProgramTaskSubmission::where('file_id', $file->id)->value('student_id')
                ?? ReportCard::where('file_id', $file->id)->value('student_id')
                ?? ProgressReport::where('file_id', $file->id)->value('student_id')
                ?? StudentPoint::where('evidence_file_id', $file->id)->value('student_id');
        }

        if ($studentId) {
            $student = Student::find($studentId);
            if (! $student) {
                throw new HttpException(403, 'Akses ditolak: Data siswa pemilik berkas tidak tersedia.');
            }

            if (! $this->matchesUserSchool($user, $student->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Berkas siswa berada di luar sekolah penugasan Anda.');
            }

            // a. Siswa pemilik berkas
            if ($user->hasRole('student') && (string) $student->user_id === (string) $user->id) {
                return;
            }

            // b. Orang tua dari siswa bersangkutan
            if ($user->hasRole('guardian')) {
                $guardian = Guardian::where('user_id', $user->id)->first();
                if ($guardian && $guardian->students()->where('students.id', $student->id)->exists()) {
                    return;
                }
                throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengakses berkas siswa ini.');
            }

            // c. Guru & Wali Kelas: Hanya dapat mengakses bila mengajar atau menjadi wali kelas siswa bersangkutan (Anti-IDOR)
            if ($user->hasRole(['teacher', 'homeroom']) || $user->teacher()->exists()) {
                $teacher = Teacher::where('user_id', $user->id)->first();
                if ($teacher) {
                    $studentClassIds = $student->classes()->pluck('classes.id');
                    $isHomeroom = SchoolClass::whereIn('id', $studentClassIds)
                        ->where('homeroom_teacher_id', $teacher->id)
                        ->exists();
                    $teaches = TeachingAssignment::where('teacher_id', $teacher->id)
                        ->whereIn('class_id', $studentClassIds)
                        ->exists();

                    if ($isHomeroom || $teaches) {
                        return;
                    }
                }
                throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses lampiran siswa di luar kelas wewenang Anda.');
            }

            // d. Guru BK (counselor) memiliki akses konseling seluruh siswa di sekolahnya
            if ($user->hasRole('counselor')) {
                return;
            }

            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengakses berkas siswa ini.');
        }

        // 8. Berkas materi/tugas/pengumuman akademik (diperiksa eksplisit per entitas, kelas, program, dan sekolah)
        if ($this->canAccessAcademicOrProgramFile($file, $user)) {
            return;
        }

        // 9. Berkas operasional spesifik per modul (Sarpras/Tiket, Perpustakaan, Humas/MoU)
        $ticket = Ticket::where('photo_file_id', $file->id)->first();
        if ($ticket) {
            if ((string) $ticket->reporter_id === (string) $user->id || $user->hasRole(['facility_staff', 'admin_tu']) || $user->hasPermission('facility.asset.manage')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses berkas tiket ini.');
        }

        if (TicketEvent::where('file_id', $file->id)->exists()) {
            if ($user->hasRole(['facility_staff', 'admin_tu']) || $user->hasPermission('facility.asset.manage')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses lampiran tiket ini.');
        }

        if (LibraryBook::where('file_id', $file->id)->orWhere('cover_file_id', $file->id)->exists()) {
            if ($user->hasRole(['librarian', 'teacher', 'homeroom', 'student', 'admin_tu']) || $user->hasPermission('library.book.manage')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses berkas perpustakaan ini.');
        }

        if (Partnership::where('mou_file_id', $file->id)->exists()) {
            if ($user->hasRole(['public_relations', 'admin_tu']) || $user->hasPermission('public_relations.manage')) {
                return;
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses dokumen kemitraan ini.');
        }

        // 9b. Dokumen Kegiatan Ekstrakurikuler (hanya pembina ekskul, staf kesiswaan/admin, atau anggota aktif ekskul satu sekolah)
        $activityDocs = ActivityDocument::with('extracurricular.coach')->where('file_id', $file->id)->get();
        if ($activityDocs->isNotEmpty()) {
            foreach ($activityDocs as $activityDoc) {
                $ekskul = $activityDoc->extracurricular;
                if ($ekskul && $this->canAccessExtracurricularResource($user, $ekskul)) {
                    return;
                }
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses dokumen ekstrakurikuler ini.');
        }

        // 9c. Pusat Unduhan Internal CMS (blokir file privat yang salah ditandai publik atau akses tamu eksternal)
        $downloads = Download::where('file_id', $file->id)->get();
        if ($downloads->isNotEmpty()) {
            $isCivitas = $user->hasRole([
                'super_admin', 'admin', 'admin_tu', 'admin_kurikulum', 'curriculum', 'principal',
                'teacher', 'homeroom', 'counselor', 'student', 'guardian', 'kesiswaan',
                'student_affairs', 'librarian', 'facility_staff', 'public_relations',
            ]) || $user->hasPermission('cms.download.manage');

            if ($isCivitas) {
                foreach ($downloads as $dl) {
                    if ($dl->visibility === 'internal' && $this->matchesUserSchool($user, $dl->school_id)) {
                        return;
                    }
                }
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses dokumen unduhan ini.');
        }

        // 9d. Berkas Modul Tata Usaha (Surat Masuk/Keluar, Arsip Digital/Dokumen Sekolah, & Layanan TU)
        $tuLetters = TuLetter::where('file_id', $file->id)->get();
        if ($tuLetters->isNotEmpty()) {
            $canReadLetter = $user->hasRole('admin_tu')
                || $user->hasPermission('tata_usaha.manage')
                || $user->hasPermission('executive.approval.manage');
            if ($canReadLetter) {
                foreach ($tuLetters as $letter) {
                    if ($this->matchesUserSchool($user, $letter->school_id)) {
                        return;
                    }
                }
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses lampiran surat ini.');
        }

        $tuDocs = TuDocument::where('file_id', $file->id)->get();
        if ($tuDocs->isNotEmpty()) {
            $canReadDoc = $user->hasRole('admin_tu') || $user->hasPermission('tata_usaha.manage');
            if ($canReadDoc) {
                foreach ($tuDocs as $tuDoc) {
                    if ($this->matchesUserSchool($user, $tuDoc->school_id)) {
                        return;
                    }
                }
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses arsip/dokumen Tata Usaha ini.');
        }

        $tuReqs = TuServiceRequest::where('file_id', $file->id)->get();
        if ($tuReqs->isNotEmpty()) {
            foreach ($tuReqs as $tuReq) {
                if (! $this->matchesUserSchool($user, $tuReq->school_id)) {
                    continue;
                }
                if ($user->hasRole('admin_tu') || $user->hasPermission('tata_usaha.manage') || ($tuReq->requested_by && (string) $tuReq->requested_by === (string) $user->id)) {
                    return;
                }
            }
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses berkas layanan Tata Usaha ini.');
        }

        // 10. Orang tua / Wali Murid: periksa apakah berkas milik anaknya
        if ($user->hasRole('guardian')) {
            $guardian = Guardian::where('user_id', $user->id)->first();
            if ($guardian) {
                $studentIds = $guardian->students()->pluck('students.id')->toArray();
                $studentUserIds = Student::whereIn('id', $studentIds)->pluck('user_id')->toArray();
                $allowedIds = array_merge($studentIds, $studentUserIds);

                if (in_array((string) $file->owner_id, $allowedIds, true)) {
                    return;
                }
            }
        }

        // Deny-by-default: akses ditolak jika tidak memenuhi salah satu aturan eksplisit di atas
        throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang untuk mengakses berkas ini.');
    }

    /**
     * Memeriksa otorisasi file akademik/program/pengumuman secara ketat per entitas & cakupan pengguna.
     */
    protected function canAccessAcademicOrProgramFile(File $file, User $user): bool
    {
        if (! $this->matchesUserSchool($user, $file->school_id)) {
            return false;
        }

        $teacher = Teacher::where('user_id', $user->id)->first();
        $student = Student::where('user_id', $user->id)->first();
        $guardian = Guardian::where('user_id', $user->id)->first();
        $childIds = $guardian ? $guardian->students()->pluck('students.id')->all() : [];
        $isAcademicAdmin = $user->hasRole(['super_admin', 'admin', 'admin_tu', 'admin_kurikulum', 'curriculum', 'principal'])
            || $user->hasPermission('academic.schedule.manage');

        $learningMaterials = LearningMaterial::with('class:id,school_id,homeroom_teacher_id')
            ->where('file_id', $file->id)
            ->get();
        foreach ($learningMaterials as $material) {
            if ($this->canAccessClassBoundAcademicItem($user, $material->class, $material->teacher_id, $teacher, $student, $childIds, $isAcademicAdmin)) {
                return true;
            }
        }

        $assignments = Assignment::with('class:id,school_id,homeroom_teacher_id')
            ->where('file_id', $file->id)
            ->get();
        foreach ($assignments as $assignment) {
            if ($this->canAccessClassBoundAcademicItem($user, $assignment->class, $assignment->teacher_id, $teacher, $student, $childIds, $isAcademicAdmin)) {
                return true;
            }
        }

        $isProgramAdmin = $isAcademicAdmin || $user->hasPermission('program.manage');
        foreach (ProgramMaterial::where('file_id', $file->id)->get() as $programMaterial) {
            if ($this->canAccessProgramResource($user, $programMaterial, $teacher, $student, $guardian, $isProgramAdmin)) {
                return true;
            }
        }

        foreach (ProgramTask::where('file_id', $file->id)->get() as $programTask) {
            if ($this->canAccessProgramResource($user, $programTask, $teacher, $student, $guardian, $isProgramAdmin)) {
                return true;
            }
        }

        $teachingMaterials = TeachingMaterial::with('uploader:id,school_id')
            ->where('file_id', $file->id)
            ->get();
        if ($teachingMaterials->isNotEmpty()) {
            $isCivitas = $user->hasRole([
                'super_admin', 'admin', 'admin_tu', 'admin_kurikulum', 'curriculum', 'principal',
                'teacher', 'homeroom', 'counselor', 'student', 'guardian', 'student_affairs',
            ]);
            if ($isCivitas) {
                foreach ($teachingMaterials as $teachingMaterial) {
                    if ($this->matchesUserSchool($user, $teachingMaterial->uploader?->school_id)) {
                        return true;
                    }
                }
            }
        }

        $announcements = Announcement::where('attachment_file_id', $file->id)->get();
        foreach ($announcements as $announcement) {
            if ($this->canAccessAnnouncementAttachment($user, $announcement, $teacher, $student, $guardian)) {
                return true;
            }
        }

        $trips = Trip::where('guide_file_id', $file->id)->get();
        if ($trips->isNotEmpty()) {
            $isCivitas = $user->hasRole([
                'super_admin', 'admin', 'admin_tu', 'admin_kurikulum', 'curriculum', 'principal',
                'teacher', 'homeroom', 'counselor', 'student', 'guardian', 'student_affairs',
            ]);
            if ($isCivitas) {
                foreach ($trips as $trip) {
                    if ($this->matchesUserSchool($user, $trip->school_id)) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    public function matchesUserSchool(User $user, ?string $entitySchoolId): bool
    {
        if ($user->hasRole('super_admin')) {
            return true;
        }

        if (! empty($entitySchoolId) && (string) $user->school_id !== (string) $entitySchoolId) {
            return false;
        }

        return true;
    }

    /**
     * Validasi otorisasi penautan berkas (attachment) pada modul Kesiswaan/CMS.
     * Mencegah IDOR file_id, cross-school attachment, berkas tanpa kepemilikan valid,
     * penyalahgunaan berkas privat/sensitif melalui jalur alternatif, serta file yang telah dihapus.
     */
    public function authorizeFileAttachment(
        string $fileId,
        User $user,
        ?string $resourceSchoolId = null,
        bool $requirePublicVisibility = false,
        bool $allowSensitiveDomain = false
    ): File {
        $file = File::where('id', $fileId)->lockForUpdate()->first();
        if (! $file || empty($file->object_key)) {
            throw new HttpException(404, 'Berkas tidak ditemukan atau tidak tersedia.');
        }

        if (! $allowSensitiveDomain && $this->isSensitiveDomainFile($file)) {
            throw new HttpException(403, 'Akses ditolak: Berkas modul sensitif tidak dapat ditautkan melalui jalur ini.');
        }

        if (! empty($file->school_id) && ! empty($resourceSchoolId) && (string) $file->school_id !== (string) $resourceSchoolId) {
            throw new HttpException(403, 'Akses ditolak: Sekolah berkas dan resource tujuan tidak konsisten.');
        }

        $ownerUser = null;
        if (! empty($file->owner_id) && in_array($file->owner_type, [null, 'User', User::class], true)) {
            $ownerUser = User::withTrashed()->find($file->owner_id);
            if ($ownerUser && ! empty($resourceSchoolId) && ! empty($ownerUser->school_id) && (string) $ownerUser->school_id !== (string) $resourceSchoolId) {
                throw new HttpException(403, 'Akses ditolak: Pemilik berkas dan resource tujuan berasal dari sekolah yang berbeda.');
            }
        }

        if (! $user->hasRole('super_admin')) {
            if (! $this->matchesUserSchool($user, $file->school_id)
                || ! $this->matchesUserSchool($user, $resourceSchoolId)
                || ($ownerUser && ! $this->matchesUserSchool($user, $ownerUser->school_id))
                || ! $this->linkedEntitiesMatchUserSchool($file, $user)) {
                throw new HttpException(403, 'Akses ditolak: Berkas berada di luar sekolah penugasan Anda.');
            }
        }

        $isPublicFile = in_array($file->visibility, ['publik', 'public'], true);
        if ($requirePublicVisibility && ! $isPublicFile) {
            throw new HttpException(422, 'Berkas privat tidak dapat ditautkan ke unduhan publik.');
        }

        if ($user->hasRole('super_admin')) {
            return $file;
        }

        if ($ownerUser && $ownerUser->trashed()) {
            throw new HttpException(403, 'Akses ditolak: Pemilik berkas sudah tidak aktif atau telah dihapus.');
        }

        if (empty($file->owner_id) || (string) $file->owner_id !== (string) $user->id) {
            throw new HttpException(403, 'Akses ditolak: Anda hanya dapat menautkan berkas milik Anda sendiri.');
        }

        return $file;
    }

    public function isSensitiveDomainFile(File $file): bool
    {
        if (in_array($file->owner_type, [
            'complaint',
            'complaint_pending',
            'Applicant',
            'Student',
            Student::class,
            'Teacher',
            'Guest',
            'question_import',
        ], true)) {
            return true;
        }

        if (in_array($file->bucket, ['leave-attachments', 'payment-proofs', 'private-complaints', 'salary-slips'], true)) {
            return true;
        }

        return TeacherSalarySlip::where('file_id', $file->id)->exists()
            || ApplicantDocument::where('file_id', $file->id)->exists()
            || Payment::where('proof_file_id', $file->id)->exists()
            || StaffAttendance::where('photo_file_id', $file->id)->exists()
            || LeaveRequest::where('attachment_file_id', $file->id)->exists()
            || AssignmentSubmission::where('file_id', $file->id)->exists()
            || ProgramTaskSubmission::where('file_id', $file->id)->exists()
            || ReportCard::where('file_id', $file->id)->exists()
            || ProgressReport::where('file_id', $file->id)->exists()
            || StudentPoint::where('evidence_file_id', $file->id)->exists()
            || Ticket::where('photo_file_id', $file->id)->exists()
            || TicketEvent::where('file_id', $file->id)->exists();
    }

    protected function canAccessExtracurricularResource(User $user, Extracurricular $ekskul): bool
    {
        if ($user->hasRole('super_admin')) {
            return true;
        }

        $ekskul->loadMissing('coach');
        $schoolIds = array_values(array_unique(array_filter([
            $ekskul->school_id,
            $ekskul->coach?->school_id,
        ], fn ($v) => ! empty($v))));

        if (count($schoolIds) > 1) {
            return false;
        }

        if (! $this->matchesUserSchool($user, $schoolIds[0] ?? null)) {
            return false;
        }

        if ($user->hasRole(['admin', 'kesiswaan', 'student_affairs'])) {
            return true;
        }

        if ($ekskul->coach && (string) $ekskul->coach->user_id === (string) $user->id) {
            return true;
        }

        if ($user->hasRole(['student', 'siswa'])) {
            $student = Student::where('user_id', $user->id)->first();
            if (! $student) {
                return false;
            }
            if (! $this->matchesUserSchool($user, $student->school_id)) {
                return false;
            }
            if (! empty($ekskul->school_id) && (string) $student->school_id !== (string) $ekskul->school_id) {
                return false;
            }

            return ExtracurricularMember::where('extracurricular_id', $ekskul->id)
                ->where('student_id', $student->id)
                ->where('status', 'aktif')
                ->exists();
        }

        return false;
    }

    /**
     * Memastikan entitas terkait (jika file->school_id kosong atau tidak konsisten) tetap sesuai school_id pengguna.
     */
    protected function linkedEntitiesMatchUserSchool(File $file, User $user): bool
    {
        if ($user->hasRole('super_admin')) {
            return true;
        }

        foreach (LearningMaterial::with('class:id,school_id')->where('file_id', $file->id)->get() as $material) {
            if (! $this->matchesUserSchool($user, $material->class?->school_id)) {
                return false;
            }
        }

        foreach (Assignment::with('class:id,school_id')->where('file_id', $file->id)->get() as $assignment) {
            if (! $this->matchesUserSchool($user, $assignment->class?->school_id)) {
                return false;
            }
        }

        foreach (TeachingMaterial::with('uploader:id,school_id')->where('file_id', $file->id)->get() as $tm) {
            if (! $this->matchesUserSchool($user, $tm->uploader?->school_id)) {
                return false;
            }
        }

        foreach (ProgramMaterial::where('file_id', $file->id)->get() as $pm) {
            if (! $this->matchesUserSchool($user, $pm->school_id)) {
                return false;
            }
        }

        foreach (ProgramTask::where('file_id', $file->id)->get() as $pt) {
            if (! $this->matchesUserSchool($user, $pt->school_id)) {
                return false;
            }
        }

        foreach (Announcement::where('attachment_file_id', $file->id)->get() as $ann) {
            if (! $this->matchesUserSchool($user, $ann->school_id)) {
                return false;
            }
        }

        foreach (Trip::where('guide_file_id', $file->id)->get() as $trip) {
            if (! $this->matchesUserSchool($user, $trip->school_id)) {
                return false;
            }
        }

        foreach (ActivityDocument::with('extracurricular:id,school_id')->where('file_id', $file->id)->get() as $doc) {
            if (! $this->matchesUserSchool($user, $doc->extracurricular?->school_id)) {
                return false;
            }
        }

        foreach (Download::where('file_id', $file->id)->get() as $dl) {
            if (! $this->matchesUserSchool($user, $dl->school_id)) {
                return false;
            }
        }

        $studentId = AssignmentSubmission::where('file_id', $file->id)->value('student_id')
            ?? LeaveRequest::where('attachment_file_id', $file->id)->value('student_id')
            ?? ReportCard::where('file_id', $file->id)->value('student_id');
        if ($studentId) {
            $studentSchoolId = Student::where('id', $studentId)->value('school_id');
            if (! $this->matchesUserSchool($user, $studentSchoolId)) {
                return false;
            }
        }

        return true;
    }

    protected function canTeacherAccessClass(Teacher $teacher, SchoolClass $class): bool
    {
        if ((string) $class->homeroom_teacher_id === (string) $teacher->id) {
            return true;
        }

        return TeachingAssignment::where('teacher_id', $teacher->id)->where('class_id', $class->id)->exists()
            || Schedule::where('teacher_id', $teacher->id)->where('class_id', $class->id)->exists();
    }

    protected function canAccessClassBoundAcademicItem(
        User $user,
        ?SchoolClass $class,
        ?string $ownerTeacherId,
        ?Teacher $teacher,
        ?Student $student,
        array $childIds,
        bool $isAcademicAdmin
    ): bool {
        if (! $this->matchesUserSchool($user, $class?->school_id)) {
            return false;
        }

        if ($isAcademicAdmin) {
            return true;
        }

        if ($teacher) {
            if ($ownerTeacherId !== null && (string) $ownerTeacherId === (string) $teacher->id) {
                return true;
            }
            if ($class && $this->canTeacherAccessClass($teacher, $class)) {
                return true;
            }
        }

        if ($class && $student) {
            if (ClassStudent::where('class_id', $class->id)->where('student_id', $student->id)->whereNull('left_at')->exists()) {
                return true;
            }
        }

        if ($class && ! empty($childIds)) {
            if (ClassStudent::where('class_id', $class->id)->whereIn('student_id', $childIds)->whereNull('left_at')->exists()) {
                return true;
            }
        }

        return false;
    }

    protected function canAccessProgramResource(
        User $user,
        ProgramMaterial|ProgramTask $resource,
        ?Teacher $teacher,
        ?Student $student,
        ?Guardian $guardian,
        bool $isProgramAdmin
    ): bool {
        if (! $this->matchesUserSchool($user, $resource->school_id)) {
            return false;
        }

        if ($isProgramAdmin || (string) $resource->created_by === (string) $user->id) {
            return true;
        }

        if ($teacher) {
            if (! empty($resource->class_id)) {
                $class = SchoolClass::find($resource->class_id);
                if ($class && $this->canTeacherAccessClass($teacher, $class)) {
                    return true;
                }
            } else {
                $homeroomIds = SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id')->all();
                $teachingIds = TeachingAssignment::where('teacher_id', $teacher->id)->pluck('class_id')->all();
                $allClassIds = array_values(array_unique(array_merge($homeroomIds, $teachingIds)));
                if (! empty($allClassIds) && SchoolClass::whereIn('id', $allClassIds)->where('program_type', $resource->program_type)->exists()) {
                    return true;
                }
            }
        }

        $programService = app(ProgramKhususService::class);
        $checkStudent = function (Student $candidate) use ($resource, $programService): bool {
            if ($programService->resolveEffectiveProgram($candidate) !== $resource->program_type) {
                return false;
            }
            if ($resource->target_scope === 'all') {
                return true;
            }
            if ($resource->target_scope === 'student') {
                return (string) $resource->assigned_student_id === (string) $candidate->id;
            }
            if ($resource->target_scope === 'class' && ! empty($resource->class_id)) {
                return ClassStudent::where('class_id', $resource->class_id)
                    ->where('student_id', $candidate->id)
                    ->whereNull('left_at')
                    ->exists();
            }

            return false;
        };

        if ($student && $checkStudent($student)) {
            return true;
        }

        if ($guardian) {
            foreach ($guardian->students as $child) {
                if ($checkStudent($child)) {
                    return true;
                }
            }
        }

        return false;
    }

    protected function canAccessAnnouncementAttachment(
        User $user,
        Announcement $announcement,
        ?Teacher $teacher,
        ?Student $student,
        ?Guardian $guardian
    ): bool {
        if (! $this->matchesUserSchool($user, $announcement->school_id)) {
            return false;
        }

        if ((string) $announcement->author_id === (string) $user->id
            || $user->hasRole(['super_admin', 'admin', 'admin_tu', 'principal', 'kepala_sekolah', 'student_affairs'])) {
            return true;
        }

        $isCivitas = $user->hasRole([
            'teacher', 'homeroom', 'counselor', 'student', 'guardian', 'curriculum', 'admin_kurikulum',
        ]);
        if (! $isCivitas) {
            return false;
        }

        $now = Carbon::now();
        if (($announcement->publish_at && $announcement->publish_at->gt($now))
            || ($announcement->expires_at && $announcement->expires_at->lt($now))) {
            return false;
        }

        if ($announcement->target_type === 'semua') {
            return true;
        }

        $targetIds = array_map('strval', (array) ($announcement->target_ids ?? []));
        if (empty($targetIds)) {
            return false;
        }

        if ($announcement->target_type === 'role') {
            $userRoles = $user->roles()->pluck('code')->map(fn ($r) => (string) $r)->all();

            return ! empty(array_intersect($targetIds, $userRoles));
        }

        $classIds = [];
        $studentIds = [];
        if ($student) {
            $studentIds[] = $student->id;
        }
        if ($guardian) {
            $studentIds = array_merge($studentIds, $guardian->students()->pluck('students.id')->all());
        }
        if (! empty($studentIds)) {
            $classIds = array_merge(
                $classIds,
                ClassStudent::whereIn('student_id', $studentIds)->whereNull('left_at')->pluck('class_id')->all()
            );
        }
        if ($teacher) {
            $classIds = array_merge(
                $classIds,
                SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id')->all(),
                TeachingAssignment::where('teacher_id', $teacher->id)->pluck('class_id')->all(),
                Schedule::where('teacher_id', $teacher->id)->pluck('class_id')->all()
            );
        }
        $classIds = array_values(array_unique(array_map('strval', $classIds)));

        if ($announcement->target_type === 'kelas') {
            return ! empty(array_intersect($targetIds, $classIds));
        }

        if ($announcement->target_type === 'tingkat' && ! empty($classIds)) {
            $gradeLevelIds = SchoolClass::whereIn('id', $classIds)->pluck('grade_level_id')->filter()->map(fn ($g) => (string) $g)->all();

            return ! empty(array_intersect($targetIds, $gradeLevelIds));
        }

        return false;
    }
}
