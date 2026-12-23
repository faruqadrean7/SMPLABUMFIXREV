import { describe, expect, it } from 'vitest';
import { studentSchema, editStudentSchema } from '@/features/master/student-dialog';
import { guardianSchema } from '@/features/master/guardian-dialog';
import { masterError } from '@/features/master/master-error';
import { ApiClientError } from '@/lib/api/errors';

describe('ADM-MST-02 Form siswa', () => {
  it('ADM-MST-02 NIK kosong hanya valid saat mengedit', () => {
    expect(studentSchema.shape.nik.safeParse('').success).toBe(false);
    expect(editStudentSchema.shape.nik.safeParse('').success).toBe(true);
    expect(editStudentSchema.shape.nik.safeParse('123').success).toBe(false);
    expect(studentSchema.shape.nis.safeParse('   ').success).toBe(false);
    expect(studentSchema.shape.birth_date.safeParse('2999-01-01').success).toBe(false);
  });

  it('ADM-MST-02 Menampilkan baris impor yang ditolak', () => {
    const error = new ApiClientError('Impor ditolak');
    Object.assign(error, { details: [{ row: 3, messages: ['NIS wajib diisi'] }] });
    expect(masterError(error)).toContain('Baris 3 — NIS wajib diisi');
  });
});

it('ADM-MST-04 Kata sandi hanya diperlukan untuk aktivasi akun', () => {
  const guardian = { full_name: 'Wali Uji', phone: '000000000' };
  expect(guardianSchema.safeParse(guardian).success).toBe(true);
  expect(guardianSchema.safeParse({ ...guardian, create_user_account: true, password: 'abc' }).success).toBe(false);
});
