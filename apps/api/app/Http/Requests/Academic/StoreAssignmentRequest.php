<?php

namespace App\Http\Requests\Academic;

use App\Http\Requests\BaseApiRequest;

class StoreAssignmentRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return [
            'class_id' => ['required', 'uuid', 'exists:classes,id'],
            'subject_id' => ['required', 'uuid', 'exists:subjects,id'],
            'title' => ['required', 'string', 'min:3', 'max:200'],
            'description' => ['nullable', 'string', 'max:2000'],
            'due_at' => ['required', 'date', 'after:now'],
            'max_score' => ['nullable', 'numeric', 'between:1,100'],
            // WAJIB: setiap tugas harus punya komponen buku nilai agar nilainya
            // bisa masuk ke buku nilai dan rapor.
            'grade_component_id' => ['required', 'uuid', 'exists:grade_components,id'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,zip', 'max:25600'],
            'file_id' => ['nullable', 'uuid', 'exists:files,id'],
            'allowed_methods' => ['nullable', 'array'],
            'allowed_methods.*' => ['string', 'in:file,text,link,photo,quiz,project'],
            'learning_goal' => ['nullable', 'string', 'max:1000'],
            'rubric' => ['nullable', 'array'],
            'weight' => ['nullable', 'string', 'max:60'],
            'allow_resubmit' => ['nullable', 'boolean'],
            'is_locked' => ['nullable', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'class_id.required' => 'Kelas tujuan tugas wajib dipilih',
            'class_id.exists' => 'Kelas tidak ditemukan di sistem',
            'subject_id.required' => 'Mata pelajaran wajib dipilih',
            'subject_id.exists' => 'Mata pelajaran tidak ditemukan di sistem',
            'title.required' => 'Judul tugas wajib diisi',
            'title.min' => 'Judul tugas minimal 3 karakter',
            'title.max' => 'Judul tugas maksimal 200 karakter',
            'due_at.required' => 'Batas waktu pengumpulan (deadline) tugas wajib diisi',
            'due_at.after' => 'Batas waktu pengumpulan harus lebih besar dari waktu saat ini',
            'max_score.between' => 'Nilai maksimal harus antara 1 sampai 100',
            'grade_component_id.exists' => 'Komponen nilai tidak ditemukan di sistem',
            'file.mimes' => 'Format berkas acuan tugas harus berupa PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, atau ZIP',
            'file.max' => 'Ukuran berkas acuan tugas maksimal 25 MB',
            'file_id.exists' => 'Berkas lampiran tidak ditemukan di sistem',
        ];
    }
}
