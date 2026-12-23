-- PostgreSQL. Aggregate counts only. No row-level data is returned.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '30s';

WITH active_students AS (
    SELECT id, school_id, user_id, nis, nisn, nik_hash, birth_date, entry_date
    FROM students WHERE deleted_at IS NULL
), active_guardians AS (
    SELECT id, school_id, user_id FROM guardians WHERE deleted_at IS NULL
), links AS (
    SELECT sg.student_id, sg.is_primary, s.school_id AS student_school, g.school_id AS guardian_school
    FROM student_guardians sg
    JOIN active_students s ON s.id = sg.student_id
    JOIN active_guardians g ON g.id = sg.guardian_id
), enrollment AS (
    SELECT s.id AS student_id, s.school_id AS student_school, c.school_id AS class_school,
           c.id AS class_id, c.academic_year_id, c.capacity
    FROM class_students cs
    JOIN active_students s ON s.id = cs.student_id
    JOIN classes c ON c.id = cs.class_id
    WHERE cs.left_at IS NULL AND c.deleted_at IS NULL
)
SELECT 'Siswa tanpa sekolah' AS pemeriksaan, count(*) AS jumlah FROM active_students WHERE school_id IS NULL
UNION ALL SELECT 'Wali tanpa sekolah', count(*) FROM active_guardians WHERE school_id IS NULL
UNION ALL SELECT 'Identitas siswa tidak lengkap', count(*) FROM active_students
    WHERE NULLIF(trim(nis), '') IS NULL OR NULLIF(trim(nisn), '') IS NULL OR nik_hash IS NULL
UNION ALL SELECT 'Tanggal siswa tidak konsisten', count(*) FROM active_students
    WHERE birth_date >= current_date OR entry_date <= birth_date
UNION ALL SELECT 'Akun siswa dihapus atau berbeda sekolah', count(*) FROM active_students s
    JOIN users u ON u.id = s.user_id WHERE u.deleted_at IS NOT NULL OR u.school_id IS DISTINCT FROM s.school_id
UNION ALL SELECT 'Akun wali dihapus atau berbeda sekolah', count(*) FROM active_guardians g
    JOIN users u ON u.id = g.user_id WHERE u.deleted_at IS NOT NULL OR u.school_id IS DISTINCT FROM g.school_id
UNION ALL SELECT 'Relasi wali lintas sekolah', count(*) FROM links WHERE guardian_school IS DISTINCT FROM student_school
UNION ALL SELECT 'Siswa dengan beberapa wali utama', count(*) FROM (
    SELECT student_id FROM links WHERE is_primary GROUP BY student_id HAVING count(*) > 1
) AS duplicates
UNION ALL SELECT 'Penempatan lintas sekolah', count(*) FROM enrollment WHERE student_school IS DISTINCT FROM class_school
UNION ALL SELECT 'Penempatan ganda per tahun ajaran', count(*) FROM (
    SELECT student_id, academic_year_id FROM enrollment GROUP BY student_id, academic_year_id HAVING count(*) > 1
) AS duplicates
UNION ALL SELECT 'Kelas melebihi kapasitas', count(*) FROM (
    SELECT class_id FROM enrollment GROUP BY class_id, capacity HAVING count(*) > capacity
) AS over_capacity;
ROLLBACK;
