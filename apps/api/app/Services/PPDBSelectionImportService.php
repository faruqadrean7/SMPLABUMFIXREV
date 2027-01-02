<?php

namespace App\Services;

use App\Models\Applicant;
use App\Models\ApplicantStatusHistory;
use App\Models\AuditLog;
use App\Models\PPDBReRegistration;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;
use ZipArchive;

class PPDBSelectionImportService
{
    public const MAX_IMPORT_BYTES = 5242880; // 5 MB

    public const MAX_SHEET_BYTES = 2097152; // 2 MB

    /**
     * Siapkan header dan baris template seleksi (dipakai untuk ekspor CSV maupun Excel .xlsx).
     *
     * @return array{headers: array<int, string>, rows: array<int, array<int, string>>}
     */
    public function buildSelectionTemplateTable(Request $request): array
    {
        /** @var User|null $actor */
        $actor = $request->user();
        $schoolId = $actor?->school_id;

        $waveId = $request->query('wave_id');
        $waveStage = $request->query('wave_stage');

        $applicants = Applicant::with('wave')
            ->when($schoolId, function ($q) use ($schoolId) {
                $q->whereHas('wave', fn ($w) => $w->where('school_id', $schoolId));
            })
            ->when($waveId, fn ($q) => $q->where('wave_id', $waveId))
            ->when($waveStage !== null && trim((string) $waveStage) !== '', function ($q) use ($waveStage) {
                $normalized = trim((string) $waveStage);
                if (in_array(strtolower($normalized), ['unassigned', '__unassigned__'], true)) {
                    $q->whereNull('wave_stage');
                } else {
                    $q->where('wave_stage', $normalized);
                }
            })
            ->where(function ($q) {
                $q->where('payment_status', 'verified')
                    ->orWhereNotNull('user_id');
            })
            ->whereNotIn('status', ['accepted_final', 'enrolled'])
            ->orderBy('registration_no')
            ->get();

        $headers = [
            'No. Pendaftaran',
            'Nama Lengkap',
            'Asal Sekolah',
            'Program Pilihan',
            'Keputusan (LULUS / TIDAK DITERIMA)',
            'Program Diterima (Reguler / Tahfiz / ICP / Inklusi)',
            'Catatan Panitia',
        ];

        $rows = [];
        foreach ($applicants as $app) {
            $decisionLabel = match ($app->selection_status) {
                'passed' => 'LULUS',
                'failed' => 'TIDAK DITERIMA',
                'scheduled' => 'TERJADWAL',
                default => '',
            };
            $programLabel = PPDBInitialFlowService::FIXED_PROGRAMS[$app->program_choice] ?? ucfirst((string) $app->program_choice);

            $rows[] = [
                (string) $app->registration_no,
                (string) $app->full_name,
                (string) ($app->origin_school ?? ''),
                $programLabel,
                $decisionLabel,
                $programLabel,
                (string) ($app->selection_notes ?? ''),
            ];
        }

        return [
            'headers' => $headers,
            'rows' => $rows,
        ];
    }

    /**
     * Unduh template CSV (kompatibel Excel) berisi pendaftar yang siap ditetapkan kelulusannya.
     *
     * @return array{filename: string, content: string}
     */
    public function exportTemplateCsv(Request $request): array
    {
        $table = $this->buildSelectionTemplateTable($request);
        $handle = fopen('php://temp', 'r+');
        if ($handle === false) {
            throw new HttpException(500, 'Gagal menyiapkan template CSV hasil seleksi.');
        }

        fputcsv($handle, $table['headers']);
        foreach ($table['rows'] as $row) {
            fputcsv($handle, array_map(fn ($cell) => $this->sanitizeCsvCell((string) $cell), $row));
        }

        rewind($handle);
        $csvBody = stream_get_contents($handle);
        fclose($handle);

        return [
            'filename' => 'template-hasil-seleksi-spmb-'.now()->format('Ymd_His').'.csv',
            'content' => "\xEF\xBB\xBF".($csvBody ?: ''),
        ];
    }

    /**
     * Baca dan cocokan rekap kelulusan dari file (.xlsx, .csv, .txt, .docx) atau tautan Google Sheets CSV.
     */
    public function previewImport(?UploadedFile $file, ?string $sheetUrl, Request $request): array
    {
        /** @var User|null $actor */
        $actor = $request->user();
        $schoolId = $actor?->school_id;

        if ($file === null && empty(trim((string) $sheetUrl))) {
            throw new HttpException(422, 'Silakan pilih berkas (Excel/CSV/Word) atau masukkan tautan Google Sheet terlebih dahulu.');
        }

        if ($file !== null) {
            $ext = strtolower($file->getClientOriginalExtension());
            $rawRows = match ($ext) {
                'xlsx' => $this->parseXlsx($file->getRealPath()),
                'docx' => $this->parseDocxTables($file->getRealPath()),
                'csv', 'txt' => $this->parseCsv($file->getRealPath()),
                default => throw new HttpException(422, 'Format berkas tidak didukung. Gunakan .xlsx, .csv, atau tabel Word (.docx).'),
            };
            $sourceType = $ext;
        } else {
            $rawRows = $this->fetchGoogleSheetCsvRows((string) $sheetUrl);
            $sourceType = 'google_sheet';
        }

        if (count($rawRows) < 2) {
            throw new HttpException(422, 'Dokumen atau sheet tidak memiliki baris header dan data pendaftar.');
        }

        [$headerIdx, $colMap] = $this->detectHeaderAndColumns($rawRows);
        if ($headerIdx === null || $colMap === null) {
            throw new HttpException(
                422,
                'Kolom tidak dikenali. Pastikan tabel memiliki kolom "No. Pendaftaran" (atau "Nama") dan kolom "Keputusan" / "Status" / "Hasil".'
            );
        }

        $applicants = Applicant::with('wave')
            ->when($schoolId, function ($q) use ($schoolId) {
                $q->whereHas('wave', fn ($w) => $w->where('school_id', $schoolId));
            })
            ->get();

        $byRegNo = [];
        $byName = [];
        foreach ($applicants as $app) {
            $regKey = strtoupper(trim((string) $app->registration_no));
            if ($regKey !== '') {
                $byRegNo[$regKey] = $app;
            }
            $nameKey = $this->normalizeNameKey((string) $app->full_name);
            if ($nameKey !== '') {
                $byName[$nameKey][] = $app;
            }
        }

        $evaluatedRows = [];
        $readyCount = 0;
        $lockedCount = 0;
        $errorCount = 0;
        $seenApplicantIds = [];

        foreach (array_slice($rawRows, $headerIdx + 1, null, true) as $rowIndex => $row) {
            $regNo = trim((string) ($row[$colMap['reg_no'] ?? -1] ?? ''));
            $fullName = trim((string) ($row[$colMap['name'] ?? -1] ?? ''));
            $decisionRaw = trim((string) ($row[$colMap['decision'] ?? -1] ?? ''));
            $programRaw = trim((string) ($row[$colMap['program'] ?? -1] ?? ''));
            $notesRaw = trim((string) ($row[$colMap['notes'] ?? -1] ?? ''));

            // Lewati baris kosong total
            if ($regNo === '' && $fullName === '' && $decisionRaw === '') {
                continue;
            }

            $lineNumber = $rowIndex + 1;
            $baseEntry = [
                'row_number' => $lineNumber,
                'input_registration_no' => $regNo,
                'input_name' => $fullName,
                'input_decision' => $decisionRaw,
                'input_program' => $programRaw,
                'notes' => $notesRaw !== '' ? mb_substr($notesRaw, 0, 1000) : null,
                'applicant_id' => null,
                'registration_no' => null,
                'full_name' => null,
                'old_selection_status' => null,
                'new_selection_status' => null,
                'old_program_choice' => null,
                'new_program_choice' => null,
                'new_program_label' => null,
                'match_status' => 'error',
                'error' => null,
            ];

            $parsedDecision = $this->parseDecisionValue($decisionRaw);
            if ($parsedDecision === null) {
                $errorCount++;
                $baseEntry['error'] = $decisionRaw === ''
                    ? 'Kolom keputusan masih kosong (isi LULUS atau TIDAK DITERIMA).'
                    : "Nilai keputusan '{$decisionRaw}' tidak dikenali (gunakan LULUS atau TIDAK DITERIMA).";
                $evaluatedRows[] = $baseEntry;

                continue;
            }

            // Cocokkan pendaftar berdasarkan No. Pendaftaran (utama) atau Nama Lengkap (bila unik)
            /** @var Applicant|null $matched */
            $matched = null;
            if ($regNo !== '') {
                $matched = $byRegNo[strtoupper($regNo)] ?? null;
            }
            if ($matched === null && $fullName !== '') {
                $candidates = $byName[$this->normalizeNameKey($fullName)] ?? [];
                if (count($candidates) === 1) {
                    $matched = $candidates[0];
                } elseif (count($candidates) > 1) {
                    $errorCount++;
                    $baseEntry['match_status'] = 'ambiguous';
                    $baseEntry['error'] = "Nama '{$fullName}' cocok ke lebih dari satu pendaftar; sertakan No. Pendaftaran.";
                    $evaluatedRows[] = $baseEntry;

                    continue;
                }
            }

            if ($matched === null) {
                $errorCount++;
                $baseEntry['match_status'] = 'not_found';
                $baseEntry['error'] = 'Pendaftar tidak ditemukan pada gelombang/sekolah Anda.';
                $evaluatedRows[] = $baseEntry;

                continue;
            }

            $baseEntry['applicant_id'] = $matched->id;
            $baseEntry['registration_no'] = $matched->registration_no;
            $baseEntry['full_name'] = $matched->full_name;
            $baseEntry['old_selection_status'] = $matched->selection_status ?? 'pending';
            $baseEntry['old_program_choice'] = $matched->program_choice;

            if (isset($seenApplicantIds[$matched->id])) {
                $errorCount++;
                $baseEntry['error'] = 'Baris duplikat untuk pendaftar yang sama.';
                $evaluatedRows[] = $baseEntry;

                continue;
            }
            $seenApplicantIds[$matched->id] = true;

            if (in_array($matched->status, ['accepted_final', 'enrolled'], true)) {
                $lockedCount++;
                $baseEntry['match_status'] = 'locked';
                $baseEntry['error'] = 'Murid sudah diterima final/aktif dan tidak dapat diubah massal.';
                $evaluatedRows[] = $baseEntry;

                continue;
            }

            if ($matched->payment_status !== 'verified' && $matched->user_id === null) {
                $errorCount++;
                $baseEntry['match_status'] = 'unverified';
                $baseEntry['error'] = 'Pembayaran formulir awal belum diverifikasi.';
                $evaluatedRows[] = $baseEntry;

                continue;
            }

            $targetProgram = $matched->program_choice ?: 'reguler';
            if ($programRaw !== '') {
                $parsedProgram = $this->parseProgramStrict($programRaw);
                if ($parsedProgram === null) {
                    $errorCount++;
                    $baseEntry['error'] = "Program '{$programRaw}' tidak dikenali (gunakan Reguler, Tahfiz, ICP, atau Inklusi).";
                    $evaluatedRows[] = $baseEntry;

                    continue;
                }
                $targetProgram = $parsedProgram;
            }

            $readyCount++;
            $baseEntry['new_selection_status'] = $parsedDecision;
            $baseEntry['new_program_choice'] = $targetProgram;
            $baseEntry['new_program_label'] = PPDBInitialFlowService::FIXED_PROGRAMS[$targetProgram] ?? ucfirst($targetProgram);
            $baseEntry['match_status'] = 'ready';
            $evaluatedRows[] = $baseEntry;
        }

        if ($evaluatedRows === []) {
            throw new HttpException(422, 'Tidak ada baris data pendaftar yang dapat diproses pada berkas tersebut.');
        }

        return [
            'source_type' => $sourceType,
            'total_rows' => count($evaluatedRows),
            'ready_count' => $readyCount,
            'locked_count' => $lockedCount,
            'error_count' => $errorCount,
            'rows' => $evaluatedRows,
        ];
    }

    /**
     * Terapkan keputusan seleksi massal secara atomik dalam transaksi DB.
     */
    public function bulkUpdateSelection(array $items, Request $request): array
    {
        /** @var User $actor */
        $actor = $request->user();
        $loginUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/').'/spmb/masuk';

        $enforceCompleteDocuments = $request->boolean('enforce_complete_documents');
        $appService = app(PPDBApplicationService::class);

        return DB::transaction(function () use ($items, $actor, $request, $loginUrl, $enforceCompleteDocuments, $appService) {
            $dedupedItems = collect($items)->keyBy('applicant_id')->values()->all();
            $updated = [];
            $skipped = [];

            foreach ($dedupedItems as $item) {
                $applicant = Applicant::with(['wave', 'track.requirements', 'documents'])->lockForUpdate()->find($item['applicant_id']);
                if (! $applicant) {
                    $skipped[] = [
                        'applicant_id' => $item['applicant_id'],
                        'reason' => 'Data pendaftar tidak ditemukan.',
                    ];

                    continue;
                }

                if ($actor->school_id && $applicant->wave?->school_id && $applicant->wave->school_id !== $actor->school_id) {
                    throw new HttpException(403, 'Anda tidak memiliki wewenang untuk mengubah data pendaftar dari sekolah lain.');
                }

                if ($applicant->payment_status !== 'verified' && $applicant->user_id === null) {
                    $skipped[] = [
                        'applicant_id' => $applicant->id,
                        'registration_no' => $applicant->registration_no,
                        'reason' => 'Pembayaran formulir awal belum diverifikasi.',
                    ];

                    continue;
                }

                if (in_array($applicant->status, ['accepted_final', 'enrolled'], true)) {
                    $skipped[] = [
                        'applicant_id' => $applicant->id,
                        'registration_no' => $applicant->registration_no,
                        'reason' => 'Murid sudah diterima final/aktif.',
                    ];

                    continue;
                }

                $oldStatus = $applicant->status;
                $selectionStatus = $item['selection_status'];
                $hasMandatoryTrackReqs = $applicant->track?->requirements?->contains('is_required', true) ?? false;
                if ($selectionStatus === 'scheduled' && ($enforceCompleteDocuments || $hasMandatoryTrackReqs)) {
                    $docSummary = $appService->computeDocumentsSummary($applicant);
                    if (! $docSummary['is_complete']) {
                        $skipped[] = [
                            'applicant_id' => $applicant->id,
                            'registration_no' => $applicant->registration_no,
                            'reason' => $docSummary['rejected_count'] > 0 && $docSummary['missing_labels'] === []
                                ? 'Masih ada berkas persyaratan yang berstatus ditolak.'
                                : 'Berkas persyaratan belum lengkap: '.implode(', ', $docSummary['missing_labels']).'.',
                        ];

                        continue;
                    }
                }
                $programChoice = ! empty($item['program_choice'])
                    ? (string) $item['program_choice']
                    : ($applicant->program_choice ?: 'reguler');
                $programLabel = PPDBInitialFlowService::FIXED_PROGRAMS[$programChoice] ?? ucfirst($programChoice);

                $updates = [
                    'selection_status' => $selectionStatus,
                    'program_choice' => $programChoice,
                ];
                if (array_key_exists('selection_notes', $item) && $item['selection_notes'] !== null && $item['selection_notes'] !== '') {
                    $updates['selection_notes'] = $item['selection_notes'];
                }
                if (array_key_exists('exam_schedule_at', $item) && $item['exam_schedule_at'] !== null && $item['exam_schedule_at'] !== '') {
                    $updates['exam_schedule_at'] = $item['exam_schedule_at'];
                }
                if (array_key_exists('exam_location', $item) && $item['exam_location'] !== null && trim((string) $item['exam_location']) !== '') {
                    $updates['exam_location'] = trim((string) $item['exam_location']);
                }
                if (array_key_exists('interview_schedule_at', $item) && $item['interview_schedule_at'] !== null && $item['interview_schedule_at'] !== '') {
                    $updates['interview_schedule_at'] = $item['interview_schedule_at'];
                }
                if (array_key_exists('interview_location', $item) && $item['interview_location'] !== null && trim((string) $item['interview_location']) !== '') {
                    $updates['interview_location'] = trim((string) $item['interview_location']);
                }

                if ($selectionStatus === 'passed') {
                    if (! in_array($applicant->status, ['re_registration_submitted', 'accepted_final', 'enrolled'], true)) {
                        $updates['status'] = 'selected';
                    }
                    $updates['decision'] = 'diterima';
                    PPDBReRegistration::firstOrCreate(
                        ['applicant_id' => $applicant->id],
                        ['status' => 'menunggu', 'payment_status' => 'pending']
                    );
                } elseif ($selectionStatus === 'failed') {
                    $updates['status'] = 'rejected';
                    $updates['decision'] = 'ditolak';
                } else {
                    if (in_array($applicant->status, ['submitted', 'selected', 'rejected'], true)) {
                        $updates['status'] = 'verified';
                    }
                    $updates['decision'] = null;
                }

                $applicant->update($updates);

                ApplicantStatusHistory::create([
                    'applicant_id' => $applicant->id,
                    'from_status' => $oldStatus,
                    'to_status' => $applicant->status,
                    'note' => "Pembaruan seleksi massal: {$selectionStatus} (Program: {$programLabel})",
                    'actor_id' => $actor->id,
                ]);

                $wa = null;
                if (in_array($selectionStatus, ['scheduled', 'passed', 'failed'], true) && ! empty($applicant->whatsapp_number)) {
                    $scheduleParts = [];
                    if ($applicant->exam_schedule_at) {
                        $scheduleParts[] = '• Ujian/Tes: '.$applicant->exam_schedule_at->format('d/m/Y H:i').' WIB'
                            .($applicant->exam_location ? ' ('.$applicant->exam_location.')' : '');
                    }
                    if ($applicant->interview_schedule_at) {
                        $scheduleParts[] = '• Wawancara: '.$applicant->interview_schedule_at->format('d/m/Y H:i').' WIB'
                            .($applicant->interview_location ? ' ('.$applicant->interview_location.')' : '');
                    }
                    $scheduleBlock = $scheduleParts !== [] ? "\n".implode("\n", $scheduleParts)."\n" : "\n";

                    $waMessage = match ($selectionStatus) {
                        'passed' => "Halo {$applicant->full_name}, pengumuman hasil seleksi SPMB SMP LAB Malang ({$applicant->registration_no}): "
                            ."Selamat, Anda dinyatakan LULUS dan DITERIMA pada Program {$programLabel}. Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melanjutkan Daftar Ulang.",
                        'failed' => "Halo {$applicant->full_name}, hasil seleksi SPMB SMP LAB Malang ({$applicant->registration_no}) pada Program {$programLabel} telah tersedia. "
                            ."Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melihat pengumuman resmi.",
                        default => "Halo {$applicant->full_name}, jadwal ujian & wawancara SPMB SMP LAB Malang ({$applicant->registration_no}) telah ditetapkan:{$scheduleBlock}"
                            ."Silakan login ke Dashboard Calon Murid ({$loginUrl}) untuk melihat informasi lengkap.",
                    };
                    $wa = PPDBInitialFlowService::dispatchWhatsAppHybrid($applicant->whatsapp_number, $waMessage);
                }

                $updated[] = [
                    'applicant_id' => $applicant->id,
                    'registration_no' => $applicant->registration_no,
                    'full_name' => $applicant->full_name,
                    'selection_status' => $applicant->selection_status,
                    'program_choice' => $applicant->program_choice,
                    'program_label' => $programLabel,
                    'status' => $applicant->status,
                    'whatsapp_url' => $wa['whatsapp_url'] ?? null,
                    'wa_status' => $wa['wa_status'] ?? null,
                ];
            }

            if ($updated !== []) {
                AuditLog::create([
                    'actor_id' => $actor->id,
                    'action' => 'ppdb.selection_bulk_updated',
                    'entity' => 'Applicant',
                    'new_value' => [
                        'updated_count' => count($updated),
                        'skipped_count' => count($skipped),
                        'applicant_ids' => array_column($updated, 'applicant_id'),
                    ],
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);
            }

            return [
                'updated_count' => count($updated),
                'skipped_count' => count($skipped),
                'updated' => $updated,
                'skipped' => $skipped,
            ];
        });
    }

    /**
     * Ambil & parse CSV dari link Google Sheet (dengan validasi ketat anti-SSRF).
     */
    protected function fetchGoogleSheetCsvRows(string $rawUrl): array
    {
        $url = trim($rawUrl);
        $parts = parse_url($url);
        if (
            ! is_array($parts)
            || strtolower((string) ($parts['scheme'] ?? '')) !== 'https'
            || strtolower((string) ($parts['host'] ?? '')) !== 'docs.google.com'
            || ! str_starts_with((string) ($parts['path'] ?? ''), '/spreadsheets/')
        ) {
            throw new HttpException(422, 'Tautan Google Sheet harus menggunakan HTTPS dan berasal dari domain docs.google.com/spreadsheets/.');
        }

        $exportUrl = $this->buildGoogleSheetCsvExportUrl($url, $parts);

        try {
            $response = Http::timeout(10)
                ->withOptions([
                    'allow_redirects' => [
                        'max' => 3,
                        'protocols' => ['https'],
                        'on_redirect' => function ($req, $res, $uri) {
                            $rScheme = strtolower((string) $uri->getScheme());
                            $rHost = strtolower((string) $uri->getHost());
                            $allowedHost = $rHost === 'docs.google.com' || str_ends_with($rHost, '.googleusercontent.com');
                            if ($rScheme !== 'https' || ! $allowedHost) {
                                throw new HttpException(422, 'Redirect tautan Google Sheet mengarah ke domain yang tidak diizinkan.');
                            }
                        },
                    ],
                ])
                ->get($exportUrl);
        } catch (HttpException $e) {
            throw $e;
        } catch (\Throwable $e) {
            throw new HttpException(422, 'Gagal mengambil data dari link Google Sheet. Pastikan koneksi dan izin baca publik/Viewer aktif.');
        }

        if (! $response->successful()) {
            throw new HttpException(422, 'Link Google Sheet tidak dapat diakses (HTTP '.$response->status().'). Pastikan akses sheet diatur ke "Siapa saja yang memiliki link dapat melihat".');
        }

        $body = $response->body();
        if (strlen($body) > self::MAX_SHEET_BYTES) {
            throw new HttpException(422, 'Ukuran data Google Sheet melebihi batas maksimum 2 MB.');
        }

        $trimmedStart = ltrim($body);
        if (
            str_starts_with(strtolower($trimmedStart), '<!doctype html')
            || str_starts_with(strtolower($trimmedStart), '<html')
        ) {
            throw new HttpException(422, 'Link Google Sheet masih meminta login Google. Aktifkan akses "Siapa saja yang memiliki link (Viewer)" atau "Publish to web (CSV)".');
        }

        return $this->parseCsvString($body);
    }

    protected function buildGoogleSheetCsvExportUrl(string $originalUrl, array $parts): string
    {
        $path = (string) ($parts['path'] ?? '');
        $query = (string) ($parts['query'] ?? '');
        $fragment = (string) ($parts['fragment'] ?? '');

        if (str_contains($path, '/pub') && str_contains($query, 'output=csv')) {
            return $originalUrl;
        }

        if (preg_match('#^/spreadsheets/d/e/([a-zA-Z0-9_-]+)#', $path)) {
            return preg_replace('#/(pubhtml|pub).*$#', '/pub?output=csv', $originalUrl) ?: $originalUrl;
        }

        if (preg_match('#^/spreadsheets/d/([a-zA-Z0-9_-]+)#', $path, $m)) {
            $gid = '0';
            if (preg_match('/gid=(\d+)/', $query.'&'.$fragment, $gm)) {
                $gid = $gm[1];
            }

            return "https://docs.google.com/spreadsheets/d/{$m[1]}/export?format=csv&gid={$gid}";
        }

        throw new HttpException(422, 'Format URL Google Spreadsheet tidak dikenali.');
    }

    protected function parseCsv(string $path): array
    {
        $content = @file_get_contents($path);
        if ($content === false) {
            throw new HttpException(422, 'Berkas CSV tidak dapat dibaca.');
        }

        return $this->parseCsvString($content);
    }

    protected function parseCsvString(string $content): array
    {
        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content) ?? $content;
        $handle = fopen('php://temp', 'r+');
        if ($handle === false) {
            return [];
        }
        fwrite($handle, $content);
        rewind($handle);

        $firstLine = fgets($handle);
        $delimiter = ',';
        if (is_string($firstLine)) {
            if (substr_count($firstLine, ';') > substr_count($firstLine, ',')) {
                $delimiter = ';';
            } elseif (substr_count($firstLine, "\t") > substr_count($firstLine, ',')) {
                $delimiter = "\t";
            }
        }
        rewind($handle);

        $rows = [];
        while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
            $rows[] = array_map(fn ($v) => trim((string) $v), $row);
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
            $sx = @simplexml_load_string($ssXml, 'SimpleXMLElement', LIBXML_NONET);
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

        $xml = @simplexml_load_string($sheetXml, 'SimpleXMLElement', LIBXML_NONET);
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
                $rowData[$colIdx] = trim($val);
            }
            $rows[] = $rowData;
        }

        return $rows;
    }

    /**
     * Ekstrak seluruh tabel dari dokumen Word (.docx) secara aman (tanpa eksternal entity).
     */
    protected function parseDocxTables(string $path): array
    {
        if (! class_exists(ZipArchive::class)) {
            throw new HttpException(500, 'Ekstensi PHP ZipArchive tidak tersedia untuk membaca berkas Word.');
        }

        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            throw new HttpException(422, 'Berkas Word (.docx) tidak valid atau rusak.');
        }

        $docXml = $zip->getFromName('word/document.xml');
        $zip->close();
        if ($docXml === false) {
            throw new HttpException(422, 'Isi dokumen Word (.docx) tidak ditemukan.');
        }

        $prevUseErrors = libxml_use_internal_errors(true);
        libxml_clear_errors();
        $dom = new \DOMDocument;
        $loaded = $dom->loadXML($docXml, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        $xmlErrs = array_map(fn ($e) => trim($e->message), libxml_get_errors());
        libxml_clear_errors();
        libxml_use_internal_errors($prevUseErrors);

        if (! $loaded) {
            throw new HttpException(422, 'Struktur XML dokumen Word (.docx) tidak dapat dibaca.');
        }

        $xpath = new \DOMXPath($dom);
        $xpath->registerNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
        $tables = $xpath->query('//w:body/w:tbl');

        $rows = [];
        if ($tables !== false) {
            foreach ($tables as $tbl) {
                $trNodes = $xpath->query('.//w:tr', $tbl);
                if ($trNodes === false) {
                    continue;
                }
                foreach ($trNodes as $tr) {
                    $tcNodes = $xpath->query('./w:tc', $tr);
                    if ($tcNodes === false) {
                        continue;
                    }
                    $rowCells = [];
                    foreach ($tcNodes as $tc) {
                        $texts = $xpath->query('.//w:t', $tc);
                        $parts = [];
                        if ($texts !== false) {
                            foreach ($texts as $tNode) {
                                $parts[] = $tNode->textContent;
                            }
                        }
                        $cellText = implode(' ', $parts);
                        $rowCells[] = trim(preg_replace('/\s+/', ' ', $cellText) ?? $cellText);
                    }
                    if ($rowCells !== []) {
                        $rows[] = $rowCells;
                    }
                }
                if ($rows !== []) {
                    break; // Gunakan tabel pertama yang berisi data terstruktur
                }
            }
        }

        return $rows;
    }

    /**
     * @return array{0: int|null, 1: array<string, int>|null}
     */
    protected function detectHeaderAndColumns(array $rows): array
    {
        foreach (array_slice($rows, 0, 15, true) as $idx => $row) {
            $map = [];
            foreach ($row as $colIdx => $cell) {
                $norm = strtolower(trim(preg_replace('/[^a-z0-9]+/i', ' ', (string) $cell) ?? ''));
                if ($norm === '') {
                    continue;
                }

                if (! isset($map['reg_no']) && (
                    str_contains($norm, 'pendaftaran')
                    || str_contains($norm, 'registrasi')
                    || str_contains($norm, 'no daftar')
                    || str_contains($norm, 'no peserta')
                    || str_contains($norm, 'nomor peserta')
                    || str_contains($norm, 'reg no')
                )) {
                    $map['reg_no'] = $colIdx;
                } elseif (! isset($map['name']) && (
                    $norm === 'nama'
                    || str_contains($norm, 'nama lengkap')
                    || str_contains($norm, 'nama siswa')
                    || str_contains($norm, 'nama peserta')
                    || str_contains($norm, 'calon')
                )) {
                    $map['name'] = $colIdx;
                } elseif (! isset($map['decision']) && (
                    str_contains($norm, 'keputusan')
                    || str_contains($norm, 'status')
                    || str_contains($norm, 'hasil')
                    || str_contains($norm, 'kelulusan')
                    || str_contains($norm, 'keterangan')
                )) {
                    $map['decision'] = $colIdx;
                } elseif (! isset($map['program']) && (
                    str_contains($norm, 'program diterima')
                    || $norm === 'program'
                    || str_contains($norm, 'jalur')
                )) {
                    $map['program'] = $colIdx;
                } elseif (! isset($map['notes']) && (
                    str_contains($norm, 'catatan')
                    || str_contains($norm, 'note')
                )) {
                    $map['notes'] = $colIdx;
                }
            }

            if ((isset($map['reg_no']) || isset($map['name'])) && isset($map['decision'])) {
                return [$idx, $map];
            }
        }

        return [null, null];
    }

    protected function parseDecisionValue(string $raw): ?string
    {
        $v = strtolower(trim(preg_replace('/\s+/', ' ', $raw) ?? $raw));
        if ($v === '') {
            return null;
        }

        if (in_array($v, ['tidak lulus', 'tidak diterima', 'ditolak', 'tolak', 'gagal', 'failed', 'fail', 'tidak'], true)
            || str_contains($v, 'tidak lulus')
            || str_contains($v, 'tidak diterima')) {
            return 'failed';
        }

        if (in_array($v, ['lulus', 'diterima', 'terima', 'passed', 'pass', 'lolos', 'ya'], true)
            || str_contains($v, 'lulus')
            || str_contains($v, 'diterima')) {
            return 'passed';
        }

        if (in_array($v, ['terjadwal', 'scheduled'], true)) {
            return 'scheduled';
        }

        if (in_array($v, ['menunggu', 'pending'], true)) {
            return 'pending';
        }

        return null;
    }

    protected function parseProgramStrict(string $raw): ?string
    {
        $v = strtolower(trim($raw));
        if ($v === '') {
            return null;
        }
        if (str_contains($v, 'tahfidz') || str_contains($v, 'tahfiz')) {
            return 'tahfidz';
        }
        if (str_contains($v, 'icp') || str_contains($v, 'internasional') || str_contains($v, 'international')) {
            return 'icp';
        }
        if (str_contains($v, 'inklusi')) {
            return 'inklusi';
        }
        if (str_contains($v, 'reguler') || str_contains($v, 'regular')) {
            return 'reguler';
        }

        return null;
    }

    protected function normalizeNameKey(string $name): string
    {
        $clean = strtolower(trim(preg_replace('/\s+/', ' ', $name) ?? $name));

        return $clean;
    }

    protected function colRefToIndex(string $ref): int
    {
        if (! preg_match('/^([A-Z]+)/i', $ref, $m)) {
            return 0;
        }
        $letters = strtoupper($m[1]);
        $idx = 0;
        for ($i = 0; $i < strlen($letters); $i++) {
            $idx = $idx * 26 + (ord($letters[$i]) - ord('A') + 1);
        }

        return max(0, $idx - 1);
    }

    protected function sanitizeCsvCell(string $value): string
    {
        $trimmed = ltrim($value);
        if ($trimmed !== '' && in_array($trimmed[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
