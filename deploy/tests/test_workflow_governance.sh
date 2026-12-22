#!/usr/bin/env bash
# Validation tests for Batch 5B CI/CD workflows and transitional test-debt gate.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
VALIDATOR="$REPO_ROOT/deploy/ci/validate-workflows.py"
DEBT_CHECKER="$REPO_ROOT/deploy/ci/check-test-debt.php"
REAL_MANIFEST="$REPO_ROOT/deploy/ci/backend-test-debt-manifest.json"

PASS_COUNT=0
FAIL_COUNT=0
TMP_DIR="$(mktemp -d /tmp/sistlabum-b5b-test.XXXXXX)"
trap 'rm -rf "$TMP_DIR"' EXIT

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  printf 'PASS: %s\n' "$1"
}

fail() {
  FAIL_COUNT=$((FAIL_COUNT + 1))
  printf 'FAIL: %s\n' "$1" >&2
}

expect_validator_fail() {
  local name="$1" ci_file="$2" deploy_file="$3"
  if python3 "$VALIDATOR" "$ci_file" "$deploy_file" >/dev/null 2>&1; then
    fail "$name (expected governance failure, got pass)"
  else
    pass "$name"
  fi
}

expect_debt_fail() {
  local name="$1" junit_file="$2" manifest_file="$3" today_arg="${4:-2026-11-30}"
  if php "$DEBT_CHECKER" "$junit_file" "$manifest_file" "$today_arg" >/dev/null 2>&1; then
    fail "$name (expected debt gate failure, got pass)"
  else
    pass "$name"
  fi
}

# 1. Fail-closed PyYAML requirement + semantic governance validation of real repo workflows
if python3 "$VALIDATOR" "$REPO_ROOT/.github/workflows/ci.yml" "$REPO_ROOT/.github/workflows/deploy.yml" >/dev/null; then
  pass "real repo ci.yml and deploy.yml pass semantic YAML governance validator"
else
  fail "real repo ci.yml or deploy.yml failed semantic YAML governance validator"
fi

# 2. Verify zero-failure gate manifest has zero exemptions
python3 - "$REPO_ROOT" "$REAL_MANIFEST" <<'PY'
import json, pathlib, sys

manifest = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
assert manifest.get("policy") == "zero-failure-strict-gate", manifest.get("policy")
entries = manifest.get("allowed_debt", [])
assert isinstance(entries, list) and len(entries) == 0, f"expected 0 exemptions in zero-failure mode, got {len(entries)}"
PY
pass "zero-failure debt manifest enforces zero exemptions"

# 3. Positive + Negative workflow governance fixtures generated via PyYAML from real workflows
python3 - "$REPO_ROOT/.github/workflows/ci.yml" "$REPO_ROOT/.github/workflows/deploy.yml" "$TMP_DIR" "$VALIDATOR" <<'PY'
import copy, pathlib, subprocess, sys, yaml

ci_orig = yaml.safe_load(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
deploy_orig = yaml.safe_load(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
out_dir = pathlib.Path(sys.argv[3])
validator = sys.argv[4]

def write_pair(tag, ci_data, deploy_data):
    c = out_dir / f"{tag}_ci.yml"
    d = out_dir / f"{tag}_deploy.yml"
    c.write_text(yaml.safe_dump(ci_data, sort_keys=False), encoding="utf-8")
    d.write_text(yaml.safe_dump(deploy_data, sort_keys=False), encoding="utf-8")
    return c, d

# Positive clone
c_ok, d_ok = write_pair("pos", copy.deepcopy(ci_orig), copy.deepcopy(deploy_orig))
subprocess.run(["python3", validator, str(c_ok), str(d_ok)], check=True, stdout=subprocess.DEVNULL)

# Neg-1: unpinned action tag
d1 = copy.deepcopy(deploy_orig)
d1["jobs"]["deploy"]["steps"][0]["uses"] = "actions/checkout@v7"
write_pair("neg_unpinned", copy.deepcopy(ci_orig), d1)

# Neg-2: overly broad permissions
d2 = copy.deepcopy(deploy_orig)
d2["permissions"] = {"contents": "write"}
write_pair("neg_broad_perms", copy.deepcopy(ci_orig), d2)

# Neg-3: deploy runs without CI test gate (needs only ci_gate or missing conclusion=='success')
d3 = copy.deepcopy(deploy_orig)
d3["jobs"]["deploy"]["needs"] = ["ci_gate"]
write_pair("neg_no_test_gate", copy.deepcopy(ci_orig), d3)

d3b = copy.deepcopy(deploy_orig)
d3b["jobs"]["ci_gate"]["if"] = "github.event_name == 'workflow_run'"
write_pair("neg_no_ci_success", copy.deepcopy(ci_orig), d3b)

# Neg-4: deploy checkout SHA mismatch (uses github.ref instead of verified CI SHA)
d4 = copy.deepcopy(deploy_orig)
d4["jobs"]["deploy"]["steps"][0]["with"]["ref"] = "${{ github.ref }}"
write_pair("neg_sha_mismatch", copy.deepcopy(ci_orig), d4)

# Neg-5: unsafe per-branch concurrency
d5 = copy.deepcopy(deploy_orig)
d5["concurrency"]["group"] = "deploy-${{ github.ref }}"
write_pair("neg_unsafe_conc", copy.deepcopy(ci_orig), d5)

# Neg-6: cancel-in-progress: true
d6 = copy.deepcopy(deploy_orig)
d6["concurrency"]["cancel-in-progress"] = True
write_pair("neg_cancel_true", copy.deepcopy(ci_orig), d6)

# Neg-7: continue-on-error: true on critical test step
c7 = copy.deepcopy(ci_orig)
c7["jobs"]["backend"]["steps"][-1]["continue-on-error"] = True
write_pair("neg_continue_err", c7, copy.deepcopy(deploy_orig))

# Neg-8: bypass workflow trigger (push / pull_request_target on deploy.yml)
d8 = copy.deepcopy(deploy_orig)
on_key = "on" if "on" in d8 else True
d8[on_key]["push"] = {"branches": ["develop"]}
write_pair("neg_bypass_trigger", copy.deepcopy(ci_orig), d8)

# Neg-9: weakened REQUIRE_STACK_SERVICES, missing rollback --if-activated, & boolean timeout-minutes
d9 = copy.deepcopy(deploy_orig)
d9["jobs"]["deploy"]["env"]["REQUIRE_STACK_SERVICES"] = "0"
write_pair("neg_no_strict_svc", copy.deepcopy(ci_orig), d9)

d10 = copy.deepcopy(deploy_orig)
for s in d10["jobs"]["deploy"]["steps"]:
    if "rollback.sh" in str(s.get("run", "")):
        s["run"] = "./deploy/kit/bin/rollback.sh \"$APP_NAME\""
write_pair("neg_no_if_activated", copy.deepcopy(ci_orig), d10)

d11 = copy.deepcopy(deploy_orig)
d11["jobs"]["deploy"]["timeout-minutes"] = True
write_pair("neg_bool_timeout", copy.deepcopy(ci_orig), d11)

# Neg-10: main tidak boleh menjadi sumber deploy (satu jalur produksi: develop)
d12 = copy.deepcopy(deploy_orig)
on_key12 = "on" if "on" in d12 else True
d12[on_key12]["workflow_run"]["branches"] = ["develop", "main"]
write_pair("neg_main_branch", copy.deepcopy(ci_orig), d12)
PY
pass "synthetic positive workflow fixture passes semantic validator"

expect_validator_fail "neg-1 rejects unpinned action tag" "$TMP_DIR/neg_unpinned_ci.yml" "$TMP_DIR/neg_unpinned_deploy.yml"
expect_validator_fail "neg-2 rejects overly broad write permissions" "$TMP_DIR/neg_broad_perms_ci.yml" "$TMP_DIR/neg_broad_perms_deploy.yml"
expect_validator_fail "neg-3a rejects deploy without test dependency" "$TMP_DIR/neg_no_test_gate_ci.yml" "$TMP_DIR/neg_no_test_gate_deploy.yml"
expect_validator_fail "neg-3b rejects deploy without CI success condition" "$TMP_DIR/neg_no_ci_success_ci.yml" "$TMP_DIR/neg_no_ci_success_deploy.yml"
expect_validator_fail "neg-4 rejects deploy checkout SHA mismatch" "$TMP_DIR/neg_sha_mismatch_ci.yml" "$TMP_DIR/neg_sha_mismatch_deploy.yml"
expect_validator_fail "neg-5 rejects per-branch deployment concurrency" "$TMP_DIR/neg_unsafe_conc_ci.yml" "$TMP_DIR/neg_unsafe_conc_deploy.yml"
expect_validator_fail "neg-6 rejects cancel-in-progress: true" "$TMP_DIR/neg_cancel_true_ci.yml" "$TMP_DIR/neg_cancel_true_deploy.yml"
expect_validator_fail "neg-7 rejects continue-on-error: true on critical step" "$TMP_DIR/neg_continue_err_ci.yml" "$TMP_DIR/neg_continue_err_deploy.yml"
expect_validator_fail "neg-8 rejects bypass push trigger on deploy.yml" "$TMP_DIR/neg_bypass_trigger_ci.yml" "$TMP_DIR/neg_bypass_trigger_deploy.yml"
expect_validator_fail "neg-9a rejects weakened REQUIRE_STACK_SERVICES" "$TMP_DIR/neg_no_strict_svc_ci.yml" "$TMP_DIR/neg_no_strict_svc_deploy.yml"
expect_validator_fail "neg-9b rejects rollback without --if-activated" "$TMP_DIR/neg_no_if_activated_ci.yml" "$TMP_DIR/neg_no_if_activated_deploy.yml"
expect_validator_fail "neg-9c rejects boolean timeout-minutes" "$TMP_DIR/neg_bool_timeout_ci.yml" "$TMP_DIR/neg_bool_timeout_deploy.yml"
expect_validator_fail "neg-10 rejects main as deploy source" "$TMP_DIR/neg_main_branch_ci.yml" "$TMP_DIR/neg_main_branch_deploy.yml"

# 4. Positive + Negative tests for check-test-debt.php (Low-3 hardened gate)
cat > "$TMP_DIR/manifest_valid.json" <<'JSON'
{
  "schema_version": 1,
  "sunset_date": "2026-12-14",
  "allowed_debt": [
    {
      "test": "Tests\\Feature\\Auth\\RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation",
      "priority": "P2",
      "expires_on": "2026-12-14"
    }
  ]
}
JSON

cat > "$TMP_DIR/junit_known.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="Feature" tests="3" failures="1" errors="0" skipped="0">
    <testcase name="test_pass" class="Tests.Feature.OkTest"/>
    <testcase name="test_be_auth_03_delete_system_role_fails_with_business_rule_violation" class="Tests.Feature.Auth.RbacTest">
      <failure type="PHPUnit\Framework\AssertionFailedError">BAD_REQUEST vs BUSINESS_RULE_VIOLATION</failure>
    </testcase>
    <testcase name="test_another_pass" class="Tests.Feature.Ok2Test"/>
  </testsuite>
</testsuites>
XML

if php "$DEBT_CHECKER" "$TMP_DIR/junit_known.xml" "$TMP_DIR/manifest_valid.json" "2026-11-30" >/dev/null; then
  pass "debt gate passes when all manifest tests ran and failures stay strictly inside manifest"
else
  fail "debt gate unexpectedly failed for matching bounded manifest"
fi

cat > "$TMP_DIR/junit_new_failure.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="Feature" tests="3" failures="2" errors="0" skipped="0">
    <testcase name="test_be_auth_03_delete_system_role_fails_with_business_rule_violation" class="Tests.Feature.Auth.RbacTest">
      <failure type="PHPUnit\Framework\AssertionFailedError">Known debt</failure>
    </testcase>
    <testcase name="test_fix_guru_11_conflicting_facility_booking_returns_409_conflict" class="Tests.Feature.Teacher.TeacherFacilityBookingFeatureTest">
      <failure type="PHPUnit\Framework\AssertionFailedError">Expected 409 got 201</failure>
    </testcase>
    <testcase name="test_pass" class="Tests.Feature.OkTest"/>
  </testsuite>
</testsuites>
XML
expect_debt_fail "debt-neg-1 blocks new / P1 regression" "$TMP_DIR/junit_new_failure.xml" "$TMP_DIR/manifest_valid.json" "2026-11-30"
expect_debt_fail "debt-neg-2 blocks expired sunset_date" "$TMP_DIR/junit_known.xml" "$TMP_DIR/manifest_valid.json" "2026-12-15"

cat > "$TMP_DIR/manifest_wildcard.json" <<'JSON'
{
  "sunset_date": "2026-12-14",
  "allowed_debt": [
    { "test": "Tests\\Feature\\Auth\\*::*", "priority": "P3", "expires_on": "2026-12-14" }
  ]
}
JSON
expect_debt_fail "debt-neg-3 blocks wildcard manifest entry" "$TMP_DIR/junit_known.xml" "$TMP_DIR/manifest_wildcard.json" "2026-11-30"

cat > "$TMP_DIR/manifest_p1.json" <<'JSON'
{
  "sunset_date": "2026-12-14",
  "allowed_debt": [
    { "test": "Tests\\Feature\\Auth\\RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation", "priority": "P1", "expires_on": "2026-12-14" }
  ]
}
JSON
expect_debt_fail "debt-neg-4 blocks P1 priority exemption" "$TMP_DIR/junit_known.xml" "$TMP_DIR/manifest_p1.json" "2026-11-30"

cat > "$TMP_DIR/junit_missing_or_renamed.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="Feature" tests="1" failures="0" errors="0" skipped="0">
    <testcase name="test_renamed_method" class="Tests.Feature.Auth.RbacTest"/>
  </testsuite>
</testsuites>
XML
expect_debt_fail "debt-neg-5 blocks missing/renamed manifest test (prevents false PASS)" "$TMP_DIR/junit_missing_or_renamed.xml" "$TMP_DIR/manifest_valid.json" "2026-11-30"

cat > "$TMP_DIR/junit_unknown_format.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<customreport tests="1"><case name="test_x"/></customreport>
XML
expect_debt_fail "debt-neg-6 fails closed on unrecognized JUnit XML root" "$TMP_DIR/junit_unknown_format.xml" "$TMP_DIR/manifest_valid.json" "2026-11-30"

cat > "$TMP_DIR/junit_suite_error.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="Feature" tests="1" failures="0" errors="1" skipped="0">
    <error type="RuntimeException">setUpBeforeClass crashed</error>
    <testcase name="test_be_auth_03_delete_system_role_fails_with_business_rule_violation" class="Tests.Feature.Auth.RbacTest"/>
  </testsuite>
</testsuites>
XML
expect_debt_fail "debt-neg-7 blocks suite-level error outside testcase" "$TMP_DIR/junit_suite_error.xml" "$TMP_DIR/manifest_valid.json" "2026-11-30"

cat > "$TMP_DIR/junit_skipped_debt.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="Feature" tests="1" failures="0" errors="0" skipped="1">
    <testcase name="test_be_auth_03_delete_system_role_fails_with_business_rule_violation" class="Tests.Feature.Auth.RbacTest">
      <skipped>Skipped in CI</skipped>
    </testcase>
  </testsuite>
</testsuites>
XML
expect_debt_fail "debt-neg-8 blocks skipped tests hiding manifest debt" "$TMP_DIR/junit_skipped_debt.xml" "$TMP_DIR/manifest_valid.json" "2026-11-30"

cat > "$TMP_DIR/manifest_dup.json" <<'JSON'
{
  "sunset_date": "2026-12-14",
  "allowed_debt": [
    { "test": "Tests\\Feature\\Auth\\RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation", "priority": "P2", "expires_on": "2026-12-14" },
    { "test": "Tests\\Feature\\Auth\\RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation", "priority": "P2", "expires_on": "2026-12-14" }
  ]
}
JSON
expect_debt_fail "debt-neg-9 blocks duplicate manifest entries" "$TMP_DIR/junit_known.xml" "$TMP_DIR/manifest_dup.json" "2026-11-30"

cat > "$TMP_DIR/manifest_past_sunset.json" <<'JSON'
{
  "sunset_date": "2026-12-14",
  "allowed_debt": [
    { "test": "Tests\\Feature\\Auth\\RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation", "priority": "P2", "expires_on": "2026-12-20" }
  ]
}
JSON
expect_debt_fail "debt-neg-10 blocks exemption expires_on beyond sunset_date" "$TMP_DIR/junit_known.xml" "$TMP_DIR/manifest_past_sunset.json" "2026-11-30"

cat > "$TMP_DIR/junit_all_pass.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="Feature" tests="2" failures="0" errors="0" skipped="0">
    <testcase name="test_a" class="Tests.Feature.OkTest"/>
    <testcase name="test_b" class="Tests.Feature.Ok2Test"/>
  </testsuite>
</testsuites>
XML
if php "$DEBT_CHECKER" "$TMP_DIR/junit_all_pass.xml" "$REAL_MANIFEST" "2026-12-16" >/dev/null; then
  pass "zero-debt gate passes after sunset_date when JUnit has zero failures/skips"
else
  fail "zero-debt gate unexpectedly failed on all-passing JUnit"
fi
expect_debt_fail "debt-neg-11 zero-debt manifest rejects any failure" "$TMP_DIR/junit_known.xml" "$REAL_MANIFEST" "2026-12-16"
expect_debt_fail "debt-neg-12 zero-debt manifest rejects any skipped test" "$TMP_DIR/junit_skipped_debt.xml" "$REAL_MANIFEST" "2026-12-16"

printf '\nSummary: %d passed, %d failed\n' "$PASS_COUNT" "$FAIL_COUNT"
[[ $FAIL_COUNT -eq 0 ]]
