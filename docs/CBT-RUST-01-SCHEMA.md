# CBT-RUST-01 · Struktur database CBT

Database khusus PostgreSQL CBT. Semua tabel memiliki `id uuid`, `created_at`, `updated_at` bila relevan, dan `school_id` pada objek yang memiliki scope sekolah. Waktu disimpan UTC.

## Konvensi

- ID dari SISTLABUM disimpan sebagai `*_external_id uuid` dan diberi unique constraint bersama school_id.
- `version` bertambah setiap perubahan yang dapat memengaruhi hasil.
- `expected_version` dipakai oleh endpoint mutasi untuk optimistic locking.
- Payload terstruktur memakai `jsonb` setelah validasi schema Rust.
- `deleted_at` dipakai untuk bank dan media yang sudah diarsipkan. Data sesi dan audit tidak dihapus secara biasa.

## Master snapshot

| Tabel | Kolom utama | Constraint |
|---|---|---|
| `cbt_school_snapshots` | school_id, sync_run_id, source_version, synced_at | unique school_id + source_version |
| `cbt_users` | school_id, external_id, role, display_name, active | unique school_id + external_id |
| `cbt_classes` | school_id, external_id, name, grade_level, active | unique school_id + external_id |
| `cbt_subjects` | school_id, external_id, name, code, active | unique school_id + external_id |
| `cbt_teacher_assignments` | school_id, teacher_external_id, class_external_id, subject_external_id, period_external_id | unique assignment scope |
| `cbt_grade_periods` | school_id, external_id, semester_external_id, name, status | unique school_id + external_id |
| `cbt_grade_components` | school_id, external_id, subject_external_id, period_external_id, name, locked_at | unique school_id + external_id |

## Bank soal dan media

| Tabel | Kolom utama | Aturan |
|---|---|---|
| `cbt_question_banks` | school_id, owner_external_id, subject_external_id, grade_level, name, status | owner hanya dapat mengubah bank dalam scope |
| `cbt_questions` | bank_id, question_type, current_version_id, status | current version immutable setelah dipakai |
| `cbt_question_versions` | question_id, version, body_json, difficulty, cognitive_level, cp_code, weight, status | unique question_id + version |
| `cbt_question_options` | question_version_id, option_key, body_json, match_key, sort_order | correct data di tabel terpisah atau encrypted projection |
| `cbt_question_keys` | question_version_id, key_json, key_hash, created_by, visibility | key tidak boleh masuk response peserta |
| `cbt_question_rubrics` | question_version_id, rubric_json, max_score, secret | pemeriksa berwenang saja |
| `cbt_media` | school_id, owner_type, owner_id, object_key, mime, size, checksum, visibility | object_key random, signed URL |
| `cbt_import_runs` | school_id, actor_id, filename_hash, status, summary_json | retry memakai file hash dan operation ID |
| `cbt_import_errors` | import_run_id, row_number, field, code, message | tidak menyimpan kredensial atau file utuh |

## Ujian dan pelaksanaan

| Tabel | Kolom utama | Aturan |
|---|---|---|
| `cbt_exams` | school_id, title, type, subject_external_id, duration_min, start_at, end_at, passing_grade, settings_json, status, version | publication state machine |
| `cbt_exam_versions` | exam_id, version, package_hash, settings_json, frozen_at, frozen_by | immutable setelah published |
| `cbt_exam_questions` | exam_version_id, question_version_id, package_key, order_no, weight_override | unique exam_version + question + package |
| `cbt_exam_rooms` | exam_id, room_external_id, session_no, capacity, proctor_assignment_json, status | unique exam_id + room + session |
| `cbt_exam_room_tokens` | exam_room_id, token_hash, expires_at, issued_by, revoked_at | raw token tidak disimpan |
| `cbt_exam_participants` | exam_id, exam_version_id, student_external_id, class_external_id, room_id, package_key, accommodation_json | unique exam_id + student |
| `cbt_exam_sessions` | participant_id, status, started_at, deadline_at, submitted_at, seed, device_id, extra_minutes, version | satu active/locked session per participant |
| `cbt_exam_question_orders` | session_id, question_id, order_no | seed menghasilkan urutan tetap |

## Jawaban, insiden, dan pengawasan

| Tabel | Kolom utama | Aturan |
|---|---|---|
| `cbt_exam_answers` | session_id, question_version_id, answer_json, is_flagged, client_revision, server_revision, answered_at, accepted_at | unique session + question; upsert idempoten |
| `cbt_exam_answer_events` | answer_id, operation_id, base_revision, payload_hash, result, created_at | audit perubahan dan konflik |
| `cbt_exam_violations` | session_id, type, occurred_at, meta_redacted, severity, review_status | IP/device fingerprint diminimalkan |
| `cbt_proctor_assignments` | exam_room_id, proctor_external_id, scope, status | scope ruang wajib |
| `cbt_proctor_actions` | exam_room_id, session_id, actor_external_id, action_type, reason, before_json, after_json, operation_id | alasan wajib untuk tindakan kritis |
| `cbt_room_events` | exam_room_id, sequence_no, event_type, public_payload_json, created_at | unique room + sequence |
| `cbt_room_presence` | exam_room_id, session_id, last_heartbeat_at, connection_state, progress_json | projection untuk monitor, bukan sumber hasil |

## Koreksi dan hasil

| Tabel | Kolom utama | Aturan |
|---|---|---|
| `cbt_grading_tasks` | exam_id, session_id, question_version_id, assigned_to, status, rubric_version | unique session + question |
| `cbt_grades` | session_id, question_version_id, raw_score, max_score, source, grader_id, revision | revision baru untuk koreksi ulang |
| `cbt_exam_results` | session_id, objective_score, essay_score, final_score, result_version, status | final hanya setelah task wajib selesai |
| `cbt_result_approvals` | exam_id, approver_id, decision, reason, result_version | approval tidak mengubah skor |
| `cbt_grade_sync_jobs` | exam_id, result_version, target, status, idempotency_key, attempts | outbox retry aman |
| `cbt_grade_sync_items` | job_id, student_external_id, component_external_id, value, status, receipt_id, error_code | status per siswa |
| `cbt_item_analysis` | exam_id, question_version_id, population, difficulty_index, discrimination_index, distractor_json | P1, job setelah close |

## Audit dan operasi

| Tabel | Kolom utama | Aturan |
|---|---|---|
| `cbt_audit_logs` | school_id, actor_id, action, entity_type, entity_id, request_id, operation_id, before_hash, after_hash, reason, created_at | payload sensitif direduksi |
| `cbt_idempotency_keys` | scope, actor_id, key, request_hash, response_hash, expires_at | unique scope + actor + key |
| `cbt_outbox_events` | event_type, aggregate_type, aggregate_id, payload_json, status, available_at, attempts | worker claim dengan lock |
| `cbt_sync_runs` | school_id, direction, cursor, status, counts_json, error_summary, started_at, finished_at | rekonsiliasi per run |

## Index minimum

```sql
CREATE UNIQUE INDEX cbt_active_session_per_participant
ON cbt_exam_sessions (participant_id)
WHERE status IN ('active', 'locked');

CREATE UNIQUE INDEX cbt_answer_once_per_question
ON cbt_exam_answers (session_id, question_version_id);

CREATE INDEX cbt_room_presence_live
ON cbt_room_presence (exam_room_id, connection_state, last_heartbeat_at);

CREATE INDEX cbt_outbox_ready
ON cbt_outbox_events (status, available_at);
```

Migration pertama harus dibuat dari database kosong. Perubahan sesudahnya maju saja, memakai expand-and-contract bila tipe atau constraint berubah. Jangan mengedit migrasi yang sudah dijalankan di staging atau produksi.
