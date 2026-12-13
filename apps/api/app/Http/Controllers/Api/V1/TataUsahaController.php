<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\TataUsaha\TataUsahaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class TataUsahaController extends Controller
{
    public function __construct(private readonly TataUsahaService $service) {}

    public function dashboard(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getDashboardSummary($request->user())]);
    }

    public function updateNumberingConfig(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pattern' => ['required', 'string', 'max:150'],
            'institution_code' => ['nullable', 'string', 'max:50'],
            'seq_padding' => ['nullable', 'integer', 'min:1', 'max:8'],
            'reset_yearly' => ['nullable', 'boolean'],
        ]);

        $schoolId = $this->service->resolveSchoolScope($request->user()) ?? $request->user()->school_id;
        $config = $this->service->updateNumberingConfig(
            $schoolId,
            $validated,
            $request->user(),
            $request
        );

        return response()->json([
            'message' => 'Format penomoran surat berhasil diperbarui.',
            'data' => $config,
        ]);
    }

    public function indexLetters(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listLetters($request->user(), $request->only(['direction', 'status', 'priority', 'needs_disposition', 'search', 'limit']))
        );
    }

    public function storeLetter(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'direction' => ['required', 'in:masuk,keluar'],
            'letter_number' => ['nullable', 'string', 'max:120'],
            'classification_code' => ['nullable', 'string', 'max:30'],
            'subject' => ['required', 'string', 'max:255'],
            'sender_or_recipient' => ['required', 'string', 'max:255'],
            'letter_date' => ['required', 'date'],
            'priority' => ['nullable', 'in:biasa,penting,segera,rahasia'],
            'status' => ['nullable', 'in:draft,terdaftar,disposisi,selesai,arsip'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'attachments_count' => ['nullable', 'integer', 'min:0', 'max:100'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,doc,docx', 'max:5120'],
        ]);

        $letter = $this->service->createLetter($request->user(), $validated, $request->file('attachment'), $request);

        return response()->json([
            'message' => 'Surat berhasil disimpan.',
            'data' => $letter,
        ], 201);
    }

    public function updateLetter(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'direction' => ['sometimes', 'in:masuk,keluar'],
            'letter_number' => ['sometimes', 'string', 'max:120'],
            'classification_code' => ['sometimes', 'string', 'max:30'],
            'subject' => ['sometimes', 'string', 'max:255'],
            'sender_or_recipient' => ['sometimes', 'string', 'max:255'],
            'letter_date' => ['sometimes', 'date'],
            'priority' => ['sometimes', 'in:biasa,penting,segera,rahasia'],
            'status' => ['sometimes', 'in:draft,terdaftar,disposisi,selesai,arsip'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'attachments_count' => ['nullable', 'integer', 'min:0', 'max:100'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,doc,docx', 'max:5120'],
        ]);

        $letter = $this->service->updateLetter($request->user(), $id, $validated, $request->file('attachment'), $request);

        return response()->json([
            'message' => 'Data surat berhasil diperbarui.',
            'data' => $letter,
        ]);
    }

    public function disposeLetter(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'disposition_to' => ['required', 'string', 'max:255'],
            'disposition_note' => ['nullable', 'string', 'max:1000'],
            'due_date' => ['nullable', 'date'],
            'status' => ['nullable', 'in:disposisi,selesai,arsip'],
        ]);

        $letter = $this->service->disposeLetter($request->user(), $id, $validated, $request);

        return response()->json([
            'message' => 'Disposisi surat berhasil dicatat.',
            'data' => $letter,
        ]);
    }

    public function dispositionPdf(Request $request, string $id): Response
    {
        $pdfBinary = $this->service->renderDispositionPdf($request->user(), $id, $request);

        return response($pdfBinary, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="lembar-disposisi-'.$id.'.pdf"',
        ]);
    }

    public function destroyLetter(Request $request, string $id): JsonResponse
    {
        $this->service->deleteLetter($request->user(), $id, $request);

        return response()->json(['message' => 'Surat berhasil dihapus.']);
    }

    public function indexDocuments(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listDocuments($request->user(), $request->only(['category', 'status', 'search', 'limit']))
        );
    }

    public function storeDocument(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:60'],
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'in:arsip_digital,dokumen_sekolah,template,inventaris'],
            'rack_location' => ['nullable', 'string', 'max:150'],
            'document_year' => ['nullable', 'integer', 'min:1990', 'max:2100'],
            'valid_until' => ['nullable', 'date'],
            'status' => ['nullable', 'in:aktif,kadaluarsa,arsip'],
            'description' => ['nullable', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,doc,docx,xls,xlsx', 'max:10240'],
        ]);

        $doc = $this->service->createDocument($request->user(), $validated, $request->file('attachment'), $request);

        return response()->json([
            'message' => 'Dokumen Tata Usaha berhasil disimpan.',
            'data' => $doc,
        ], 201);
    }

    public function updateDocument(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'string', 'max:60'],
            'title' => ['sometimes', 'string', 'max:255'],
            'category' => ['sometimes', 'in:arsip_digital,dokumen_sekolah,template,inventaris'],
            'rack_location' => ['nullable', 'string', 'max:150'],
            'document_year' => ['nullable', 'integer', 'min:1990', 'max:2100'],
            'valid_until' => ['nullable', 'date'],
            'status' => ['sometimes', 'in:aktif,kadaluarsa,arsip'],
            'description' => ['nullable', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,doc,docx,xls,xlsx', 'max:10240'],
        ]);

        $doc = $this->service->updateDocument($request->user(), $id, $validated, $request->file('attachment'), $request);

        return response()->json([
            'message' => 'Dokumen Tata Usaha berhasil diperbarui.',
            'data' => $doc,
        ]);
    }

    public function destroyDocument(Request $request, string $id): JsonResponse
    {
        $this->service->deleteDocument($request->user(), $id, $request);

        return response()->json(['message' => 'Dokumen berhasil dihapus.']);
    }

    public function indexServiceRequests(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listServiceRequests($request->user(), $request->only(['service_type', 'status', 'search', 'limit']))
        );
    }

    public function storeServiceRequest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_type' => ['required', 'in:surat_keterangan,legalisir,pengajuan_lain'],
            'applicant_name' => ['required', 'string', 'max:200'],
            'applicant_role' => ['nullable', 'in:siswa,guru,pegawai,alumni,umum'],
            'applicant_identifier' => ['nullable', 'string', 'max:100'],
            'purpose' => ['required', 'string', 'max:255'],
            'copies_count' => ['nullable', 'integer', 'min:1', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $item = $this->service->createServiceRequest($request->user(), $validated, $request);

        return response()->json([
            'message' => 'Pengajuan layanan TU berhasil dicatat.',
            'data' => $item,
        ], 201);
    }

    public function processServiceRequest(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:diajukan,diproses,selesai,ditolak'],
            'issued_letter_number' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $item = $this->service->processServiceRequest($request->user(), $id, $validated, $request, $request->file('attachment'));

        return response()->json([
            'message' => 'Status pengajuan berhasil diperbarui.',
            'data' => $item,
        ]);
    }

    public function serviceRequestPdf(Request $request, string $id): Response
    {
        $pdfBinary = $this->service->renderServiceRequestPdf($request->user(), $id, $request);

        return response($pdfBinary, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="dokumen-tu-'.$id.'.pdf"',
        ]);
    }

    public function myServiceRequests(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listMyServiceRequests($request->user()),
        ]);
    }

    public function storeMyServiceRequest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_type' => ['required', 'in:surat_keterangan,legalisir,pengajuan_lain'],
            'purpose' => ['required', 'string', 'max:255'],
            'copies_count' => ['nullable', 'integer', 'min:1', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $item = $this->service->createMyServiceRequest($request->user(), $validated, $request);

        return response()->json([
            'message' => 'Pengajuan layanan Tata Usaha berhasil dikirim.',
            'data' => $item,
        ], 201);
    }

    public function indexAgendas(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listAgendas($request->user(), $request->only(['status', 'category', 'search', 'limit']))
        );
    }

    public function storeAgenda(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'in:rapat,upacara,kegiatan_siswa,kunjungan,lainnya'],
            'event_date' => ['required', 'date'],
            'start_time' => ['nullable', 'string', 'max:10'],
            'end_time' => ['nullable', 'string', 'max:10'],
            'location' => ['nullable', 'string', 'max:200'],
            'pic_name' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'in:terjadwal,berlangsung,selesai,dibatalkan'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $agenda = $this->service->createAgenda($request->user(), $validated, $request);

        return response()->json([
            'message' => 'Agenda kegiatan berhasil dibuat.',
            'data' => $agenda,
        ], 201);
    }

    public function updateAgenda(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'category' => ['sometimes', 'in:rapat,upacara,kegiatan_siswa,kunjungan,lainnya'],
            'event_date' => ['sometimes', 'date'],
            'start_time' => ['nullable', 'string', 'max:10'],
            'end_time' => ['nullable', 'string', 'max:10'],
            'location' => ['nullable', 'string', 'max:200'],
            'pic_name' => ['nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'in:terjadwal,berlangsung,selesai,dibatalkan'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $agenda = $this->service->updateAgenda($request->user(), $id, $validated, $request);

        return response()->json([
            'message' => 'Agenda berhasil diperbarui.',
            'data' => $agenda,
        ]);
    }

    public function destroyAgenda(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAgenda($request->user(), $id, $request);

        return response()->json(['message' => 'Agenda berhasil dihapus.']);
    }
}
