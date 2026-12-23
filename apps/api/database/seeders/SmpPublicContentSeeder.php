<?php

namespace Database\Seeders;

use App\Models\File;
use App\Models\Page;
use App\Models\Post;
use App\Models\PostCategory;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * WEB-CMS-REAL-01: konten publik yang ditarik dari situs resmi SMP Laboratorium UM.
 *
 * Seeder ini hanya menyimpan teks publik dan URL aset asli; tidak membuat foto
 * sintetis, tidak menyalin data siswa, dan aman dijalankan berulang.
 */
class SmpPublicContentSeeder extends Seeder
{
    private const SCHOOL_ID = '00000000-0000-0000-0000-000000000001';
    private const SOURCE = 'https://smplab-um.sch.id/';

    public function run(): void
    {
        $author = User::query()->where('username', 'superadmin')->first();
        if (! $author) {
            $this->command?->warn('WEB-CMS-REAL-01 dilewati: akun penulis superadmin belum tersedia.');
            return;
        }

        DB::transaction(function () use ($author): void {
            $this->seedSiteSettings();
            $categories = $this->seedCategories();
            $this->seedPages();
            $this->seedPosts($author->id, $categories);
        });

        $this->command?->info('WEB-CMS-REAL-01: konten publik resmi SMP Laboratorium UM disemai.');
    }

    private function seedSiteSettings(): void
    {
        $sections = [
            'identity' => [
                'name' => 'SMP Laboratorium Universitas Negeri Malang',
                'tagline' => 'Unggul dalam Iman, Prestasi, Kemandirian, Sosial dan Budi Pekerti serta Berbudaya Lingkungan',
                'logo_url' => self::SOURCE.'wp-content/uploads/2024/09/Group-1-2.png',
            ],
            'contact' => [
                'phone' => '(0341) 588550',
                'email' => 'smp.laboratorium.um@gmail.com',
            ],
            'address' => [
                'street' => 'Jl. Simpang Bogor No. T-7, Sumbersari, Kec. Lowokwaru',
                'city' => 'Kota Malang, Jawa Timur',
                'postal_code' => '65145',
            ],
            'profile' => [
                'vision' => 'Unggul dalam Iman, Prestasi, Kemandirian, Sosial dan Budi Pekerti serta Berbudaya Lingkungan',
                'mission' => [
                    'Melaksanakan pembelajaran universal dan bimbingan secara efektif sehingga setiap siswa berkembang secara optimal sesuai potensinya.',
                    'Menumbuhkan semangat keunggulan dan membantu setiap siswa mengenali potensinya.',
                    'Menumbuhkan keunggulan dalam penerapan ilmu pengetahuan, teknologi, dan seni.',
                    'Menumbuhkan penghayatan ajaran agama dan budaya bangsa sehingga siswa kompeten dan berakhlak mulia.',
                    'Mendorong lulusan berkualitas, berprestasi, berakhlak tinggi, dan bertakwa.',
                    'Meningkatkan kepedulian terhadap pelestarian lingkungan melalui program 3R.',
                ],
            ],
        ];

        foreach ($sections as $key => $value) {
            SiteSetting::updateOrCreate(
                ['setting_key' => $key],
                ['school_id' => self::SCHOOL_ID, 'setting_value' => $value]
            );
        }
    }

    /** @return array<string, PostCategory> */
    private function seedCategories(): array
    {
        $result = [];
        foreach (['Berita' => 'berita', 'Informasi SPMB' => 'informasi-spmb', 'Kesiswaan' => 'kesiswaan'] as $name => $slug) {
            $result[$slug] = PostCategory::updateOrCreate(
                ['slug' => $slug],
                ['school_id' => self::SCHOOL_ID, 'name' => $name]
            );
        }
        return $result;
    }

    private function seedPages(): void
    {
        $pages = [
            'visi-misi' => [
                'title' => 'Visi & Misi SMP Laboratorium UM',
                'content' => '<h2>Visi</h2><p>Unggul dalam Iman, Prestasi, Kemandirian, Sosial dan Budi Pekerti serta Berbudaya Lingkungan.</p><h2>Misi</h2><ul><li>Melaksanakan pembelajaran universal dan bimbingan secara efektif.</li><li>Menumbuhkan semangat keunggulan dan potensi siswa.</li><li>Mendorong keunggulan ilmu pengetahuan, teknologi, dan seni.</li><li>Menanamkan penghayatan agama dan budaya bangsa.</li><li>Meningkatkan kepedulian lingkungan melalui 3R.</li></ul><p><small>Sumber: <a href="'.self::SOURCE.'" rel="nofollow">situs resmi SMP Laboratorium UM</a>.</small></p>',
            ],
            'tentang-smp-lab-um' => [
                'title' => 'Tentang SMP Laboratorium UM',
                'content' => '<p>SMP Laboratorium Universitas Negeri Malang berada di Jl. Simpang Bogor No. T-7, Sumbersari, Kecamatan Lowokwaru, Kota Malang, Jawa Timur 65145.</p><p>Informasi sekolah, organisasi siswa, kabar sekolah, agenda, dan SPMB dipublikasikan melalui situs resmi sekolah.</p><p><small>Sumber: <a href="'.self::SOURCE.'" rel="nofollow">smplab-um.sch.id</a>.</small></p>',
            ],
        ];

        foreach ($pages as $slug => $page) {
            Page::updateOrCreate(
                ['slug' => $slug],
                ['school_id' => self::SCHOOL_ID, 'title' => $page['title'], 'content' => $page['content'], 'status' => 'terbit']
            );
        }
    }

    /** @param array<string, PostCategory> $categories */
    private function seedPosts(string $authorId, array $categories): void
    {
        $posts = [
            [
                'slug' => 'spmb-2026-2027', 'title' => 'SPMB 2026/2027', 'category' => 'informasi-spmb',
                'published_at' => '2026-01-17 00:00:00',
                'image' => self::SOURCE.'wp-content/uploads/2026/01/Poster-SPMB-SMP-Lab-UM-2026-4-204x300.jpg',
                'content' => '<p>Penerimaan peserta didik baru SMP Laboratorium Universitas Negeri Malang untuk tahun ajaran 2026/2027.</p><p>Informasi jalur, jadwal, persyaratan, dan pengumuman pendaftaran tersedia pada halaman SPMB resmi sekolah.</p>',
            ],
            [
                'slug' => 'maulid-nabi-muhammad-1446', 'title' => 'Maulid Nabi Muhammad 1446', 'category' => 'kesiswaan',
                'published_at' => '2025-01-17 00:00:00',
                'image' => self::SOURCE.'wp-content/uploads/2025/01/Tim-Banjari-yang-Mengiringi-Selawat-Nabi-300x169.jpg',
                'content' => '<p>Peringatan Maulid Nabi Muhammad 1446 menjadi ruang bagi warga sekolah untuk menumbuhkan kecintaan kepada Rasulullah melalui kegiatan keagamaan dan selawat.</p>',
            ],
            [
                'slug' => 'icp-camp-kindness-keeps-nation', 'title' => 'ICP Camp “Kindness Keeps Nation”', 'category' => 'kesiswaan',
                'published_at' => '2025-01-15 00:00:00',
                'image' => self::SOURCE.'wp-content/uploads/2025/01/Screenshot-2025-01-09-083143-300x169.png',
                'content' => '<p>ICP Camp “Kindness Keeps Nation” mengangkat pembiasaan kebaikan, kepedulian, dan pengalaman belajar bersama dalam program International Class Program.</p>',
            ],
            [
                'slug' => 'peningkatan-kualitas-diri-dimulai-dari-sekarang', 'title' => 'Peningkatan Kualitas Diri Dimulai dari Sekarang untuk Manfaat yang Akan Datang', 'category' => 'berita',
                'published_at' => '2025-01-13 00:00:00',
                'image' => self::SOURCE.'wp-content/uploads/2025/01/42108-ilustrasi-meningkatkan-kualitas-diri-300x168.jpg',
                'content' => '<p>Artikel ini membahas peningkatan kualitas diri sebagai proses memperbaiki keterampilan, pengetahuan, sikap, dan perilaku.</p><p>Pesan utamanya: terus belajar, mengelola waktu, menjaga kesehatan, bersikap adaptif, dan membangun kelompok belajar.</p>',
            ],
            [
                'slug' => 'ppdb-tahun-ajaran-2025-2026', 'title' => 'PPDB Tahun Ajaran 2025/2026', 'category' => 'informasi-spmb',
                'published_at' => '2025-01-09 00:00:00',
                'image' => self::SOURCE.'wp-content/uploads/2025/01/Flyer-SMP-Lab-UM-1-1024x725.jpeg',
                'content' => '<p>Penerimaan Peserta Didik Baru (PPDB) tahun ajaran 2025/2026 dibuka pada Senin, 6 Januari 2025.</p><p>Silakan merujuk pengumuman resmi sekolah untuk informasi pendaftaran dan jadwal selengkapnya.</p>',
            ],
        ];

        foreach ($posts as $postData) {
            $file = File::updateOrCreate(
                ['object_key' => $postData['image']],
                [
                    'school_id' => self::SCHOOL_ID,
                    'bucket' => 'external-public-media',
                    'mime_type' => 'image/jpeg',
                    'size_bytes' => 0,
                    'visibility' => 'publik',
                ]
            );

            $post = Post::updateOrCreate(
                ['slug' => $postData['slug']],
                [
                    'school_id' => self::SCHOOL_ID,
                    'category_id' => $categories[$postData['category']]->id,
                    'author_id' => $authorId,
                    'cover_file_id' => $file->id,
                    'title' => $postData['title'],
                    'content' => $postData['content'].'<p><small>Sumber: <a href="'.self::SOURCE.$postData['slug'].'/" rel="nofollow">situs resmi SMP Laboratorium UM</a>.</small></p>',
                    'status' => 'terbit',
                    'visibility' => 'publik',
                    'published_at' => $postData['published_at'],
                ]
            );

            if ($file->owner_id !== $post->id || $file->owner_type !== 'post') {
                $file->update(['owner_id' => $post->id, 'owner_type' => 'post']);
            }
        }
    }
}
