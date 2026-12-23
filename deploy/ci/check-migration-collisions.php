<?php

declare(strict_types=1);

$directory = $argv[1] ?? __DIR__.'/../../apps/api/database/migrations';
$files = glob(rtrim($directory, '/').'/[0-9]*_*.php') ?: [];
$seen = [];
$knownLegacyCollisions = [
    '2026_12_02_000003' => [
        '2026_12_02_000003_add_ktp_and_map_coordinates_to_students_and_guardians.php',
        '2026_12_02_000003_add_ppdb_exam_and_interview_scores.php',
    ],
];

foreach ($files as $file) {
    $basename = basename($file);
    $timestamp = substr($basename, 0, 17);
    if (! preg_match('/^\d{4}_\d{2}_\d{2}_\d{6}$/', $timestamp)) {
        continue;
    }
    $seen[$timestamp][] = $basename;
}

$collisions = array_filter($seen, static function (array $names, string $timestamp) use ($knownLegacyCollisions): bool {
    sort($names);
    $allowed = $knownLegacyCollisions[$timestamp] ?? null;
    if ($allowed !== null) {
        sort($allowed);
    }

    return count($names) > 1 && $names !== $allowed;
}, ARRAY_FILTER_USE_BOTH);

foreach ($knownLegacyCollisions as $timestamp => $names) {
    if (($seen[$timestamp] ?? null) === $names) {
        fwrite(STDOUT, "Known legacy migration collision retained for {$timestamp}; do not rename applied files.\n");
    }
}
if ($collisions !== []) {
    fwrite(STDERR, "Migration timestamp collision(s) detected:\n");
    foreach ($collisions as $timestamp => $names) {
        fwrite(STDERR, "- {$timestamp}: ".implode(', ', $names)."\n");
    }
    exit(1);
}

fwrite(STDOUT, "Migration timestamps are unique.\n");
