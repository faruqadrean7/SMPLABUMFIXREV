#!/usr/bin/env python3
"""
Semantic validator for CI & Production Deployment GitHub Actions workflows.
Fails closed if PyYAML is unavailable or any security/governance invariant fails.
"""

from __future__ import annotations

import pathlib
import re
import sys
from typing import Any

import yaml  # Required dependency: do NOT silently degrade on ImportError.

SHA_40_RE = re.compile(r"^[^@\s]+@[0-9a-f]{40}$")
ALLOWED_READ_PERMS = {"contents", "actions", "checks", "statuses", "metadata"}
ALLOWED_DEPLOY_TRIGGERS = {"workflow_run", "workflow_dispatch"}


def fail(msg: str) -> None:
    print(f"GOVERNANCE VIOLATION: {msg}", file=sys.stderr)
    sys.exit(1)


def load_yaml(path: pathlib.Path) -> dict[str, Any]:
    if not path.is_file():
        fail(f"Workflow file missing: {path}")
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        fail(f"{path.name}: top-level YAML did not parse to a mapping")
    return data


def get_triggers(wf: dict[str, Any], name: str) -> dict[str, Any]:
    # PyYAML (YAML 1.1) parses unquoted `on:` as boolean True.
    triggers = wf.get("on") if "on" in wf else wf.get(True)
    if not isinstance(triggers, dict) or not triggers:
        fail(f"{name}: missing or invalid 'on' triggers mapping")
    return triggers


def validate_permissions(perms: Any, scope: str) -> None:
    if not isinstance(perms, dict) or not perms:
        fail(f"{scope}: explicit least-privilege permissions mapping required (got {perms!r})")
    for k, v in perms.items():
        if k not in ALLOWED_READ_PERMS or v != "read":
            fail(f"{scope}: overly broad or disallowed permission {k!r}: {v!r}")


def validate_common_workflow(wf: dict[str, Any], wf_name: str) -> None:
    validate_permissions(wf.get("permissions"), f"{wf_name} top-level")

    jobs = wf.get("jobs")
    if not isinstance(jobs, dict) or not jobs:
        fail(f"{wf_name}: missing jobs mapping")

    for job_id, job in jobs.items():
        if not isinstance(job, dict):
            fail(f"{wf_name}.jobs.{job_id}: must be a mapping")
        if job.get("continue-on-error") in (True, "true", "True"):
            fail(f"{wf_name}.jobs.{job_id}: continue-on-error is forbidden")

        timeout = job.get("timeout-minutes")
        if isinstance(timeout, bool) or not isinstance(timeout, int) or timeout <= 0 or timeout > 60:
            fail(f"{wf_name}.jobs.{job_id}: valid timeout-minutes (1..60) required, got {timeout!r}")

        if "permissions" in job:
            validate_permissions(job["permissions"], f"{wf_name}.jobs.{job_id}")

        steps = job.get("steps")
        if not isinstance(steps, list) or not steps:
            fail(f"{wf_name}.jobs.{job_id}: must define steps")
        for idx, step in enumerate(steps, 1):
            if not isinstance(step, dict):
                fail(f"{wf_name}.jobs.{job_id}.steps[{idx}]: must be a mapping")
            if step.get("continue-on-error") in (True, "true", "True"):
                fail(f"{wf_name}.jobs.{job_id}.steps[{idx}]: continue-on-error is forbidden")
            if "uses" in step:
                uses_val = str(step["uses"]).strip()
                if not SHA_40_RE.match(uses_val):
                    fail(f"{wf_name}.jobs.{job_id}.steps[{idx}]: action must be pinned to 40-hex commit SHA, got {uses_val!r}")


def validate_ci(ci: dict[str, Any]) -> None:
    validate_common_workflow(ci, "ci.yml")
    triggers = get_triggers(ci, "ci.yml")
    if "push" not in triggers:
        fail("ci.yml: missing push trigger")

    jobs = ci["jobs"]
    for req_job in ("backend", "frontend"):
        if req_job not in jobs:
            fail(f"ci.yml: missing required job {req_job!r}")

    backend_runs = "\n".join(str(s.get("run", "")) for s in jobs["backend"]["steps"])
    for needle in (
        "Batch6aP1RemediationTest.php",
        "Batch4SecurityHardeningTest.php",
        "Batch3SecurityHardeningTest.php",
        "Batch2MultiSchoolIsolationTest.php",
        "check-test-debt.php",
        "deploy/tests/test_deployment_safety.sh",
        "deploy/tests/test_workflow_governance.sh",
    ):
        if needle not in backend_runs:
            fail(f"ci.yml: backend job missing required gate/test reference: {needle}")


def validate_deploy(deploy: dict[str, Any]) -> None:
    validate_common_workflow(deploy, "deploy.yml")
    triggers = get_triggers(deploy, "deploy.yml")

    extra_triggers = set(triggers.keys()) - ALLOWED_DEPLOY_TRIGGERS
    if extra_triggers:
        fail(f"deploy.yml: disallowed workflow trigger(s) bypassing CI gate: {sorted(extra_triggers)}")
    if "workflow_run" not in triggers:
        fail("deploy.yml: must trigger via workflow_run from CI")

    wf_run = triggers["workflow_run"]
    if not isinstance(wf_run, dict):
        fail("deploy.yml: on.workflow_run must be a mapping")
    if wf_run.get("workflows") != ["CI"]:
        fail(f"deploy.yml: workflow_run.workflows must strictly be ['CI'], got {wf_run.get('workflows')!r}")
    if wf_run.get("types") != ["completed"]:
        fail(f"deploy.yml: workflow_run.types must be ['completed'], got {wf_run.get('types')!r}")
    branches = wf_run.get("branches")
    if not isinstance(branches, list) or branches != ["develop"]:
        fail(f"deploy.yml: workflow_run.branches must be exactly ['develop'] (satu jalur produksi), got {branches!r}")

    conc = deploy.get("concurrency")
    if not isinstance(conc, dict):
        fail("deploy.yml: top-level concurrency mapping required")
    if conc.get("group") != "deploy-production":
        fail(f"deploy.yml: global concurrency group must be 'deploy-production', got {conc.get('group')!r}")
    if conc.get("cancel-in-progress") is not False:
        fail(f"deploy.yml: cancel-in-progress must be strict False, got {conc.get('cancel-in-progress')!r}")

    jobs = deploy["jobs"]
    for req_job in ("ci_gate", "test", "deploy"):
        if req_job not in jobs:
            fail(f"deploy.yml: missing required job {req_job!r}")

    gate_job = jobs["ci_gate"]
    gate_if = str(gate_job.get("if", ""))
    if "conclusion == 'success'" not in gate_if or "event == 'push'" not in gate_if or "refs/heads/develop" not in gate_if:
        fail("deploy.yml: ci_gate job `if` must verify workflow_run event=='push', conclusion=='success', and the develop branch")
    if "main" in gate_if:
        fail("deploy.yml: ci_gate job `if` must not accept main as a deploy source")
    gate_script = "\n".join(str(s.get("run", "")) for s in gate_job["steps"])
    for needle in (
        "r\"[0-9a-f]{40}\"",
        ".github/workflows/ci.yml",
        "input_sha != target_sha",
        "Backend (PostgreSQL & Concurrency)",
        "Frontend (Typecheck, Lint & Build)",
    ):
        if needle not in gate_script:
            fail(f"deploy.yml: ci_gate verification script missing semantic check: {needle}")

    test_job = jobs["test"]
    if test_job.get("needs") != "ci_gate" and test_job.get("needs") != ["ci_gate"]:
        fail(f"deploy.yml: test job must depend on ci_gate, got needs={test_job.get('needs')!r}")
    test_checkout = [s for s in test_job["steps"] if "uses" in s and "checkout" in str(s["uses"])]
    if not test_checkout or test_checkout[0].get("with", {}).get("ref") != "${{ needs.ci_gate.outputs.target_sha }}":
        fail("deploy.yml: test job must checkout exact needs.ci_gate.outputs.target_sha")
    test_runs = "\n".join(str(s.get("run", "")) for s in test_job["steps"])
    for needle in (
        "EXPECTED_SHA",
        "check-test-debt.php",
        'os.path.abspath(root.attrib["bootstrap"]',
        "deploy/tests/test_deployment_safety.sh",
        "deploy/tests/test_workflow_governance.sh",
    ):
        if needle not in test_runs:
            fail(f"deploy.yml: test job missing required check/rewrite: {needle}")

    deploy_job = jobs["deploy"]
    deploy_needs = deploy_job.get("needs")
    if not isinstance(deploy_needs, list) or set(deploy_needs) != {"ci_gate", "test"}:
        fail(f"deploy.yml: deploy job must depend on both ['ci_gate', 'test'], got {deploy_needs!r}")
    if deploy_job.get("environment") != "production":
        fail(f"deploy.yml: deploy job must target environment 'production', got {deploy_job.get('environment')!r}")

    deploy_env = deploy_job.get("env") or {}
    if deploy_env.get("REQUIRE_QUEUE_WORKER") != "1" or deploy_env.get("REQUIRE_STACK_SERVICES") != "1":
        fail("deploy.yml: deploy job env must enforce REQUIRE_QUEUE_WORKER='1' and REQUIRE_STACK_SERVICES='1'")

    deploy_checkout = [s for s in deploy_job["steps"] if "uses" in s and "checkout" in str(s["uses"])]
    if not deploy_checkout or deploy_checkout[0].get("with", {}).get("ref") != "${{ needs.ci_gate.outputs.target_sha }}":
        fail("deploy.yml: deploy job must checkout exact needs.ci_gate.outputs.target_sha")

    deploy_runs = "\n".join(str(s.get("run", "")) for s in deploy_job["steps"])
    if "ACTUAL_SHA" not in deploy_runs or "EXPECTED_SHA" not in deploy_runs:
        fail("deploy.yml: deploy job must assert ACTUAL_SHA == EXPECTED_SHA")

    rollback_steps = [s for s in deploy_job["steps"] if "rollback.sh" in str(s.get("run", ""))]
    if not rollback_steps:
        fail("deploy.yml: deploy job missing rollback step")
    rb_run = str(rollback_steps[0].get("run", ""))
    if "--if-activated" not in rb_run or "--target" not in rb_run or rollback_steps[0].get("if") != "failure()":
        fail("deploy.yml: rollback step must have `if: failure()` and use `--if-activated --target`")


def main() -> None:
    if len(sys.argv) != 3:
        print("Usage: validate-workflows.py <ci.yml> <deploy.yml>", file=sys.stderr)
        sys.exit(2)

    ci = load_yaml(pathlib.Path(sys.argv[1]))
    deploy = load_yaml(pathlib.Path(sys.argv[2]))
    validate_ci(ci)
    validate_deploy(deploy)
    print("WORKFLOW_GOVERNANCE_OK")


if __name__ == "__main__":
    main()
