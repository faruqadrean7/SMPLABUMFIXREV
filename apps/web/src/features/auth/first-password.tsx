'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { apiClient } from '@/lib/api/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const schema = z.object({
  current_password: z.string().min(1, 'Masukkan kata sandi sementara.'),
  new_password: z.string().min(8, 'Gunakan minimal 8 karakter.'),
  new_password_confirmation: z.string(),
}).refine((data) => data.current_password !== data.new_password, {
  path: ['new_password'], message: 'Pilih kata sandi yang berbeda dari kata sandi sementara.',
}).refine((data) => data.new_password === data.new_password_confirmation, {
  path: ['new_password_confirmation'], message: 'Konfirmasi kata sandi tidak cocok.',
});

const fields = [
  ['current_password', 'Kata sandi sementara'],
  ['new_password', 'Kata sandi baru'],
  ['new_password_confirmation', 'Ulangi kata sandi baru'],
] as const;

export function FirstPassword({ logout }: { logout: () => Promise<void> }) {
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({});
  const { register, handleSubmit, setError, formState: { isSubmitting, errors } } =
    useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const save = handleSubmit(async (data) => {
    try {
      await apiClient.post('/auth/change-password', data);
      await logout();
    } catch (error) {
      setError('root', { message: error instanceof Error ? error.message : 'Kata sandi gagal diperbarui.' });
    }
  });

  return (
    <main className="school-ui campus-login flex min-h-screen items-center justify-center bg-slate-50 p-5">
      <form className="w-full max-w-md space-y-5 rounded-xl border bg-white p-6 shadow-sm" onSubmit={save}>
        <h1 className="text-xl font-bold text-slate-900">Ganti kata sandi sementara</h1>
        <p className="text-sm text-slate-700">
          Gunakan minimal 8 karakter. Setelah menyimpan, masuk kembali dengan kata sandi baru.
        </p>
        {fields.map(([name, label]) => {
          const isVisible = !!visibleFields[name];
          return (
            <div key={name}>
              <label className="text-sm font-medium" htmlFor={name}>{label}</label>
              <div className="relative mt-1">
                <Input
                  {...register(name)}
                  id={name}
                  type={isVisible ? 'text' : 'password'}
                  className="pr-10"
                  disabled={isSubmitting}
                  autoComplete={name === 'current_password' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  onClick={() => setVisibleFields((prev) => ({ ...prev, [name]: !prev[name] }))}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:text-slate-700"
                  aria-label={isVisible ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
                  aria-pressed={isVisible}
                >
                  {isVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors[name] && <p role="alert" className="text-sm text-red-700">{errors[name]?.message}</p>}
            </div>
          );
        })}
        {errors.root && <p role="alert" className="text-sm text-red-700">{errors.root.message}</p>}
        <div className="flex justify-between gap-3">
          <Button type="button" disabled={isSubmitting} variant="outline" onClick={logout}>Keluar</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Menyimpan…' : 'Simpan dan keluar'}</Button>
        </div>
      </form>
    </main>
  );
}
