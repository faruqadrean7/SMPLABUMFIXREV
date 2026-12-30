<?php

namespace App\Console\Commands;

use App\Models\File;
use App\Models\Page;
use App\Models\Post;
use App\Models\PostCategory;
use App\Models\School;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class ImportWordPressCms extends Command
{
    protected $signature = 'cms:import-wordpress
        {--source= : Direktori cms-import hasil audit WordPress}
        {--school-id= : UUID sekolah tujuan}
        {--author=superadmin : Username penulis berita}
        {--with-media : Salin media pulihan ke storage publik}
        {--dry-run : Validasi dan hitung tanpa menulis database atau storage}';

    protected $description = 'Import konten publik WordPress ke CMS sekolah secara idempoten';

    /** @var array<string, string> */
    private array $mediaByLegacyId = [];

    public function handle(): int
    {
        $source = $this->resolveSource();
        $schoolId = (string) $this->option('school-id');
        $authorUsername = (string) $this->option('author');
        $dryRun = (bool) $this->option('dry-run');

        if (! (bool) preg_match('/^[0-9a-f-]{36}$/i', $schoolId)) {
            $this->error('school-id wajib berupa UUID yang valid.');

            return self::FAILURE;
        }

        $files = $this->readJson($source.'/media.json');
        $categories = $this->readJson($source.'/post-categories.json');
        $pages = $this->readJson($source.'/pages.json');
        $posts = $this->readJson($source.'/posts.json');

        if (! $dryRun) {
            School::query()->findOrFail($schoolId);
            $author = User::query()->where('username', $authorUsername)->first();
            if (! $author) {
                $this->error("Akun penulis '{$authorUsername}' tidak ditemukan.");

                return self::FAILURE;
            }
            if ($author->school_id && (string) $author->school_id !== $schoolId) {
                $this->error('Akun penulis berada di sekolah yang berbeda.');

                return self::FAILURE;
            }
        } else {
            $author = null;
        }

        $this->info($dryRun ? 'Mode dry-run. Tidak ada perubahan yang ditulis.' : 'Mode import. Konten akan di-upsert secara idempoten.');

        try {
            $result = $dryRun
                ? $this->runImport($files, $categories, $pages, $posts, $schoolId, $source, $author?->id, true)
                : DB::transaction(fn (): array => $this->runImport(
                    $files,
                    $categories,
                    $pages,
                    $posts,
                    $schoolId,
                    $source,
                    $author?->id,
                    false,
                ));
            [$mediaCount, $categoryMap, $pageCount, $postCount] = $result;
        } catch (Throwable $exception) {
            report($exception);
            $this->error('Import gagal: '.$exception->getMessage());

            return self::FAILURE;
        }

        $this->table(
            ['Jenis', 'Jumlah diproses'],
            [
                ['Media', $mediaCount],
                ['Kategori', count($categoryMap)],
                ['Halaman siap impor', $pageCount],
                ['Berita siap impor', $postCount],
            ]
        );
        $this->line('Agenda, galeri, buletin, dan unduhan tetap menunggu review dari cms-import/*-candidates.json.');

        return self::SUCCESS;
    }

    private function resolveSource(): string
    {
        $configured = $this->option('source');
        $candidates = $configured !== null && $configured !== ''
            ? [(string) $configured]
            : [
                base_path('../migration-analysis/cms-import'),
                base_path('../../migration-analysis/cms-import'),
                base_path('migration-analysis/cms-import'),
            ];
        foreach ($candidates as $candidate) {
            $source = realpath($candidate);
            if ($source && is_file($source.'/import-manifest.json')) {
                return $source;
            }
        }

        throw new \RuntimeException('Direktori import tidak valid atau import-manifest.json tidak ditemukan. Gunakan --source=/path/cms-import.');
    }

    /** @param list<array<string, mixed>> $files */
    /** @param list<array<string, mixed>> $categories */
    /** @param list<array<string, mixed>> $pages */
    /** @param list<array<string, mixed>> $posts */
    /** @return array{0: int, 1: array<string, string>, 2: int, 3: int} */
    private function runImport(array $files, array $categories, array $pages, array $posts, string $schoolId, string $source, ?string $authorId, bool $dryRun): array
    {
        $mediaCount = $this->importMedia($files, $schoolId, $source, $dryRun);
        $categoryMap = $this->importCategories($categories, $schoolId, $dryRun);
        $pageCount = $this->importPages($pages, $schoolId, $dryRun);
        $postCount = $this->importPosts($posts, $schoolId, $authorId, $categoryMap, $dryRun);

        return [$mediaCount, $categoryMap, $pageCount, $postCount];
    }

    /** @return list<array<string, mixed>> */
    private function readJson(string $path): array
    {
        if (! is_file($path)) {
            throw new \RuntimeException("Berkas import tidak ditemukan: {$path}");
        }

        $decoded = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        if (! is_array($decoded) || ! array_is_list($decoded)) {
            throw new \RuntimeException("Format JSON harus berupa array: {$path}");
        }

        return $decoded;
    }

    /** @param list<array<string, mixed>> $items */
    private function importMedia(array $items, string $schoolId, string $source, bool $dryRun): int
    {
        if (! $this->option('with-media')) {
            foreach ($items as $item) {
                foreach ((array) ($item['legacy_attachment_ids'] ?? []) as $legacyId) {
                    $this->mediaByLegacyId[(string) $legacyId] = '';
                }
            }

            return 0;
        }

        $mediaRoot = dirname($source).'/media_valid';
        $count = 0;
        foreach ($items as $item) {
            $relative = ltrim((string) ($item['extracted_path'] ?? ''), '/');
            $input = $mediaRoot.'/'.$relative;
            if (! is_file($input)) {
                $this->warn("Media dilewati karena file tidak ditemukan: {$relative}");

                continue;
            }

            $checksum = (string) ($item['sha256'] ?? '');
            if (! preg_match('/^[a-f0-9]{64}$/i', $checksum)) {
                $this->warn("Media dilewati karena checksum tidak valid: {$relative}");

                continue;
            }

            $extension = strtolower(pathinfo($relative, PATHINFO_EXTENSION));
            $objectKey = 'cms/wordpress/'.$checksum.($extension !== '' ? '.'.$extension : '');
            if (! $dryRun) {
                $bytes = file_get_contents($input);
                if ($bytes === false || hash('sha256', $bytes) !== strtolower($checksum)) {
                    throw new \RuntimeException("Checksum media tidak cocok: {$relative}");
                }
                Storage::disk('public')->put($objectKey, $bytes);
                $file = File::query()->updateOrCreate(
                    ['school_id' => $schoolId, 'checksum' => strtolower($checksum)],
                    [
                        'owner_id' => null,
                        'owner_type' => 'wordpress_import',
                        'bucket' => 'public',
                        'object_key' => $objectKey,
                        'mime_type' => (string) ($item['mime_type'] ?? 'application/octet-stream'),
                        'size_bytes' => (int) ($item['size_bytes'] ?? filesize($input)),
                        'visibility' => 'publik',
                    ]
                );
                foreach ((array) ($item['legacy_attachment_ids'] ?? []) as $legacyId) {
                    $this->mediaByLegacyId[(string) $legacyId] = (string) $file->id;
                }
            }
            $count++;
        }

        return $count;
    }

    /** @param list<array<string, mixed>> $items */
    /** @return array<string, string> */
    private function importCategories(array $items, string $schoolId, bool $dryRun): array
    {
        $map = [];
        foreach ($items as $item) {
            $slug = Str::slug((string) ($item['slug'] ?? ''));
            if ($slug === '') {
                continue;
            }
            if ($dryRun) {
                $map[$slug] = '';

                continue;
            }
            $category = PostCategory::query()->updateOrCreate(
                ['slug' => $slug],
                ['school_id' => $schoolId, 'name' => (string) ($item['name'] ?? $slug)]
            );
            $map[$slug] = (string) $category->id;
        }

        return $map;
    }

    /** @param list<array<string, mixed>> $items */
    private function importPages(array $items, string $schoolId, bool $dryRun): int
    {
        $count = 0;
        foreach ($items as $item) {
            if (($item['migration_status'] ?? '') !== 'ready_for_import') {
                continue;
            }
            if ($this->isUnsafeLegacyContent($item)) {
                $this->warn('Halaman mencurigakan dilewati: '.(string) ($item['slug'] ?? 'tanpa-slug'));

                continue;
            }
            $slug = Str::slug((string) ($item['slug'] ?? ''));
            if ($slug === '') {
                continue;
            }
            if (! $dryRun) {
                Page::query()->updateOrCreate(
                    ['slug' => $slug],
                    [
                        'school_id' => $schoolId,
                        'title' => (string) ($item['title'] ?? $slug),
                        'content' => $this->sanitizeHtml((string) ($item['content'] ?? '')),
                        'status' => in_array($item['status'] ?? 'draft', ['draft', 'terbit'], true) ? $item['status'] : 'draft',
                    ]
                );
            }
            $count++;
        }

        return $count;
    }

    /** @param list<array<string, mixed>> $items */
    /** @param array<string, string> $categoryMap */
    private function importPosts(array $items, string $schoolId, ?string $authorId, array $categoryMap, bool $dryRun): int
    {
        if (! $dryRun && ! $authorId) {
            throw new \RuntimeException('Author wajib tersedia untuk import berita.');
        }
        $count = 0;
        foreach ($items as $item) {
            if (($item['migration_status'] ?? '') !== 'ready_for_import') {
                continue;
            }
            $slug = Str::slug((string) ($item['slug'] ?? ''));
            $categorySlug = Str::slug((string) ($item['category_slug'] ?? 'berita-sekolah'));
            if ($slug === '' || ! isset($categoryMap[$categorySlug])) {
                continue;
            }
            if (! $dryRun) {
                Post::query()->updateOrCreate(
                    ['slug' => $slug],
                    [
                        'school_id' => $schoolId,
                        'category_id' => $categoryMap[$categorySlug] ?: null,
                        'author_id' => $authorId,
                        'cover_file_id' => $this->mediaByLegacyId[(string) ($item['featured_media_legacy_id'] ?? '')] ?? null,
                        'title' => (string) ($item['title'] ?? $slug),
                        'content' => $this->sanitizeHtml((string) ($item['content'] ?? '')),
                        'status' => in_array($item['status'] ?? 'arsip', ['draft', 'terbit', 'arsip'], true) ? $item['status'] : 'arsip',
                        'visibility' => ($item['visibility'] ?? 'publik') === 'publik' ? 'publik' : 'internal',
                        'published_at' => $item['published_at'] ?: null,
                    ]
                );
            }
            $count++;
        }

        return $count;
    }

    private function sanitizeHtml(string $html): string
    {
        $clean = preg_replace(
            [
                '#<\s*(script|iframe|object|embed|svg|style|applet|form)\b[^>]*>.*?<\s*/\s*\1\s*>#is',
                '#<\s*/?\s*(script|iframe|object|embed|svg|style|applet|meta|base|link)\b[^>]*>#is',
                '/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/iu',
                '/\b(href|src|action|formaction|poster|data)\s*=\s*(["\']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"\'>\s]*\2/iu',
            ],
            ['', '', '', '$1="#"'],
            $html
        );

        return is_string($clean) ? $clean : strip_tags($html);
    }

    /** @param array<string, mixed> $item */
    private function isUnsafeLegacyContent(array $item): bool
    {
        $text = Str::lower((string) ($item['title'] ?? '').' '.strip_tags((string) ($item['content'] ?? '')));

        return Str::contains($text, ['hacked by', 'x7exploit', 'risxploit', '#fuckpetinggi']);
    }
}
