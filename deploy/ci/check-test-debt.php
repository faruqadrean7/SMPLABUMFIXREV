#!/usr/bin/env php
<?php

declare(strict_types=1);

/**
 * Transitional No-New-Failure Gate for Backend PHPUnit JUnit XML results.
 *
 * Enforces (fail-closed):
 * 1. Manifest JSON is valid, contains no wildcards or P0/P1 exemptions, and has not passed sunset_date.
 * 2. JUnit XML conforms strictly to PHPUnit structure with matching suite/testcase totals.
 * 3. Every manifest exemption matches an executed <testcase> (no missing/renamed/skipped false PASS).
 * 4. Every non-passing case in JUnit XML is bounded inside the P2/P3 manifest; any new failure/error exits 1.
 */

if ($argc < 3) {
    fwrite(STDERR, "Usage: check-test-debt.php <junit.xml> <manifest.json> [today-YYYY-MM-DD]\n");
    exit(2);
}

$junitPath = $argv[1];
$manifestPath = $argv[2];
$today = $argv[3] ?? gmdate('Y-m-d');

$isValidDate = static function (string $date): bool {
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1) {
        return false;
    }
    $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
    $errors = DateTimeImmutable::getLastErrors();

    return $dt !== false && $dt->format('Y-m-d') === $date && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0));
};

if (! $isValidDate($today)) {
    fwrite(STDERR, "ERROR: Invalid today date format (expected YYYY-MM-DD): {$today}\n");
    exit(2);
}

if (! is_file($junitPath) || ! is_readable($junitPath)) {
    fwrite(STDERR, "ERROR: JUnit XML report not found: {$junitPath}\n");
    exit(2);
}
if (! is_file($manifestPath) || ! is_readable($manifestPath)) {
    fwrite(STDERR, "ERROR: Debt manifest not found: {$manifestPath}\n");
    exit(2);
}

$manifest = json_decode((string) file_get_contents($manifestPath), true);
if (! is_array($manifest) || ! isset($manifest['allowed_debt']) || ! is_array($manifest['allowed_debt'])) {
    fwrite(STDERR, "ERROR: Invalid manifest JSON structure.\n");
    exit(2);
}

$sunsetDate = (string) ($manifest['sunset_date'] ?? '');
$hasDebtExemptions = ! empty($manifest['allowed_debt']);

if ($hasDebtExemptions) {
    if (! $isValidDate($sunsetDate)) {
        fwrite(STDERR, "ERROR: Invalid or missing manifest sunset_date (expected YYYY-MM-DD): {$sunsetDate}\n");
        exit(1);
    }
    if ($today > $sunsetDate) {
        fwrite(STDERR, "ERROR: Transitional debt manifest expired (sunset_date={$sunsetDate}, today={$today}). Remove manifest and enforce zero failures.\n");
        exit(1);
    }
} elseif ($sunsetDate !== '' && ! $isValidDate($sunsetDate)) {
    fwrite(STDERR, "ERROR: Invalid manifest sunset_date (expected YYYY-MM-DD): {$sunsetDate}\n");
    exit(1);
}

$allowedMap = [];
$exactTestPattern = '/^Tests\\\\(?:[A-Za-z0-9_]+\\\\)+[A-Za-z0-9_]+::[A-Za-z_][A-Za-z0-9_]*$/';
foreach ($manifest['allowed_debt'] as $entry) {
    if (! is_array($entry)) {
        fwrite(STDERR, "ERROR: Manifest entry must be an object.\n");
        exit(1);
    }
    $testId = (string) ($entry['test'] ?? '');
    $prio = strtoupper((string) ($entry['priority'] ?? ''));
    if (array_key_exists('expires_on', $entry)) {
        if (! is_string($entry['expires_on'])) {
            fwrite(STDERR, "ERROR: expires_on must be a YYYY-MM-DD string for {$testId}\n");
            exit(1);
        }
        $expiresOn = $entry['expires_on'];
    } else {
        $expiresOn = $sunsetDate;
    }

    if (preg_match($exactTestPattern, $testId) !== 1) {
        fwrite(STDERR, "ERROR: Manifest test identifier must be exact FQCN::method without wildcards: {$testId}\n");
        exit(1);
    }
    if (! in_array($prio, ['P2', 'P3'], true)) {
        fwrite(STDERR, "ERROR: Manifest cannot exempt priority '{$prio}' (only P2/P3 permitted): {$testId}\n");
        exit(1);
    }
    if (! $isValidDate($expiresOn)) {
        fwrite(STDERR, "ERROR: Invalid expires_on date for {$testId}: {$expiresOn}\n");
        exit(1);
    }
    if ($expiresOn > $sunsetDate) {
        fwrite(STDERR, "ERROR: Exemption expires_on ({$expiresOn}) cannot exceed manifest sunset_date ({$sunsetDate}): {$testId}\n");
        exit(1);
    }
    if ($today > $expiresOn) {
        fwrite(STDERR, "ERROR: Exemption expired for {$testId} (expires_on={$expiresOn}, today={$today}).\n");
        exit(1);
    }
    if (isset($allowedMap[$testId])) {
        fwrite(STDERR, "ERROR: Duplicate test entry in manifest: {$testId}\n");
        exit(1);
    }
    $allowedMap[$testId] = $entry;
}

libxml_use_internal_errors(true);
$xml = simplexml_load_file($junitPath, SimpleXMLElement::class, LIBXML_NONET);
if ($xml === false) {
    fwrite(STDERR, "ERROR: Failed to parse JUnit XML: {$junitPath}\n");
    exit(2);
}

$rootName = $xml->getName();
if (! in_array($rootName, ['testsuites', 'testsuite'], true)) {
    fwrite(STDERR, "ERROR: Unrecognized JUnit root element <{$rootName}>.\n");
    exit(2);
}

$topSuites = $rootName === 'testsuites' ? $xml->testsuite : [$xml];
if (count($topSuites) === 0) {
    fwrite(STDERR, "ERROR: JUnit XML contains no <testsuite> elements.\n");
    exit(2);
}

$declaredTests = 0;
$declaredFailures = 0;
$declaredErrors = 0;
$declaredSkipped = 0;
foreach ($topSuites as $topSuite) {
    foreach (['tests', 'failures', 'errors', 'skipped'] as $attr) {
        if ($attr === 'tests' && ! isset($topSuite[$attr])) {
            fwrite(STDERR, "ERROR: JUnit <testsuite> missing numeric 'tests' attribute.\n");
            exit(2);
        }
        if (isset($topSuite[$attr]) && preg_match('/^\d+$/', (string) $topSuite[$attr]) !== 1) {
            fwrite(STDERR, "ERROR: JUnit <testsuite> non-numeric '{$attr}' attribute: {$topSuite[$attr]}\n");
            exit(2);
        }
    }
    $declaredTests += (int) $topSuite['tests'];
    $declaredFailures += (int) ($topSuite['failures'] ?? 0);
    $declaredErrors += (int) ($topSuite['errors'] ?? 0);
    $declaredSkipped += (int) ($topSuite['skipped'] ?? 0);
}

if ($declaredTests === 0) {
    fwrite(STDERR, "ERROR: JUnit XML declares 0 tests.\n");
    exit(2);
}

$nonPassing = [];
foreach ($xml->xpath('//testsuite/failure | //testsuite/error') ?: [] as $suiteFailure) {
    $parentSuite = $suiteFailure->xpath('..')[0] ?? null;
    $suiteName = $parentSuite ? (string) ($parentSuite['name'] ?? 'unknown_suite') : 'unknown_suite';
    $nonPassing[] = [
        'type' => 'suite_' . $suiteFailure->getName(),
        'test' => "Suite::{$suiteName}",
        'message' => trim((string) $suiteFailure),
    ];
}

$testcases = $xml->xpath('//testcase');
if ($testcases === false || count($testcases) === 0) {
    fwrite(STDERR, "ERROR: JUnit XML contains 0 <testcase> elements.\n");
    exit(2);
}

$totalTests = count($testcases);
if ($totalTests !== $declaredTests) {
    fwrite(STDERR, "ERROR: JUnit declared test count ({$declaredTests}) mismatches parsed <testcase> count ({$totalTests}).\n");
    exit(2);
}

$executedMap = [];
$skippedCount = 0;
$allowedChildTags = ['failure', 'error', 'skipped', 'system-out', 'system-err'];
foreach ($testcases as $tc) {
    $rawClass = (string) ($tc['classname'] ?? $tc['class'] ?? '');
    $name = (string) ($tc['name'] ?? '');
    if ($rawClass === '' || $name === '') {
        fwrite(STDERR, "ERROR: Malformed <testcase> missing classname/class or name attribute.\n");
        exit(2);
    }
    $class = str_replace('.', '\\', $rawClass);
    $fullName = "{$class}::{$name}";
    $executedMap[$fullName] = true;

    foreach ($tc->children() as $child) {
        $tag = $child->getName();
        if (! in_array($tag, $allowedChildTags, true)) {
            fwrite(STDERR, "ERROR: Unrecognized JUnit <testcase> child <{$tag}> on {$fullName}.\n");
            exit(2);
        }
    }

    if (isset($tc->failure)) {
        $nonPassing[] = ['type' => 'failure', 'test' => $fullName, 'message' => trim((string) $tc->failure)];
    } elseif (isset($tc->error)) {
        $nonPassing[] = ['type' => 'error', 'test' => $fullName, 'message' => trim((string) $tc->error)];
    } elseif (isset($tc->skipped)) {
        $skippedCount++;
        $nonPassing[] = ['type' => 'skipped', 'test' => $fullName, 'message' => trim((string) $tc->skipped) ?: 'Test was skipped'];
    }
}

$actualFailureOrErrorCount = count(array_filter(
    $nonPassing,
    static fn (array $item): bool => $item['type'] !== 'skipped'
));
if (($declaredFailures + $declaredErrors) !== $actualFailureOrErrorCount) {
    fwrite(STDERR, 'ERROR: JUnit aggregate failure/error mismatch (declared=' . ($declaredFailures + $declaredErrors) . ", parsed={$actualFailureOrErrorCount}).\n");
    exit(1);
}
if ($declaredSkipped !== $skippedCount) {
    fwrite(STDERR, "ERROR: JUnit aggregate skipped mismatch (declared={$declaredSkipped}, parsed={$skippedCount}).\n");
    exit(1);
}

$missingFromJunit = array_values(array_diff(array_keys($allowedMap), array_keys($executedMap)));
if (! empty($missingFromJunit)) {
    fwrite(STDERR, "\nBLOCKED: Manifest test(s) missing or renamed in JUnit output (prevents false PASS):\n");
    foreach ($missingFromJunit as $missingTest) {
        fwrite(STDERR, "  - {$missingTest}\n");
    }
    exit(1);
}

$unexpected = [];
$matchedDebt = [];
foreach ($nonPassing as $item) {
    $id = $item['test'];
    if ($item['type'] !== 'skipped' && isset($allowedMap[$id])) {
        $matchedDebt[] = $id;
    } else {
        $unexpected[] = $item;
    }
}

$resolvedDebt = array_values(array_diff(array_keys($allowedMap), $matchedDebt));

echo "Total testcases evaluated : {$totalTests}\n";
echo "Matched known P2/P3 debt  : " . count($matchedDebt) . " / " . count($allowedMap) . "\n";
echo "Resolved since manifest   : " . count($resolvedDebt) . "\n";
echo "Unexpected failures/errors: " . count($unexpected) . "\n";

if (! empty($unexpected)) {
    fwrite(STDERR, "\nBLOCKED: New, skipped, or disallowed test failures detected:\n");
    foreach ($unexpected as $u) {
        $firstLine = strtok($u['message'], "\r\n") ?: '';
        fwrite(STDERR, "  - [{$u['type']}] {$u['test']}: {$firstLine}\n");
    }
    exit(1);
}

if (! $hasDebtExemptions) {
    echo "PASS: Zero failures, zero errors, and zero skipped tests verified (zero-debt gate).\n";
} else {
    echo "PASS: Zero new failures outside bounded P2/P3 transitional manifest (expires {$sunsetDate}).\n";
}
exit(0);
