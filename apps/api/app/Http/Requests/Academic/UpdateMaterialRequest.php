<?php

namespace App\Http\Requests\Academic;

use App\Http\Requests\BaseApiRequest;

class UpdateMaterialRequest extends BaseApiRequest
{
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'min:3', 'max:200'],
            'description' => ['nullable', 'string', 'max:2000'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,zip,mp4', 'max:51200'],
            'file_id' => ['nullable', 'uuid', 'exists:files,id'],
            'chapter_title' => ['nullable', 'string', 'max:150'],
            'material_type' => ['nullable', 'string', 'max:40'],
            'publish_at' => ['nullable', 'date'],
            'downloadable' => ['nullable', 'boolean'],
            'video_url' => ['nullable', 'url', 'max:500'],
            'content_body' => ['nullable', 'string', 'max:30000'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Judul materi wajib diisi',
            'title.min' => 'Judul materi minimal 3 karakter',
            'title.max' => 'Judul materi maksimal 200 karakter',
            'file.mimes' => 'Format berkas materi harus berupa PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, ZIP, atau MP4',
            'file.max' => 'Ukuran berkas materi maksimal 50 MB',
            'file_id.exists' => 'Berkas lampiran materi tidak ditemukan di sistem',
        ];
    }
}
