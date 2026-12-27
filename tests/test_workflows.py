"""Validation and security tests for GitHub Actions workflows and update_all.sh."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pytest
import yaml

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS_DIR = ROOT / ".github" / "workflows"
CI_WORKFLOW = WORKFLOWS_DIR / "ci.yml"
UPDATE_WORKFLOW = WORKFLOWS_DIR / "update-catalog.yml"
UPDATE_SCRIPT = ROOT / "scripts" / "update_all.sh"

EXPRESSION_RE = re.compile(r"\$\{\{[^}]+\}\}")
SECRET_PRINT_RE = re.compile(r"(echo|printf|print)\b.*\$\{?(GOOGLE_API_KEY|OPENAI_API_KEY)\b")


def _load_workflow(path: Path) -> dict[str, Any]:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert isinstance(data, dict), f"{path.name} must parse to a YAML mapping"
    return data


def _get_triggers(workflow: dict[str, Any]) -> dict[str, Any]:
    # PyYAML 1.1 parses unquoted `on:` as boolean True.
    triggers = workflow.get("on", workflow.get(True))
    assert isinstance(triggers, dict), "Workflow must define an `on:` mapping"
    return triggers


def _iter_steps(workflow: dict[str, Any]) -> list[dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    for job in (workflow.get("jobs") or {}).values():
        steps.extend(job.get("steps") or [])
    return steps


def test_ci_workflow_structure() -> None:
    wf = _load_workflow(CI_WORKFLOW)
    triggers = _get_triggers(wf)

    assert "pull_request" in triggers
    assert "main" in triggers["pull_request"]["branches"]
    assert "push" in triggers
    assert "main" in triggers["push"]["branches"]
    assert "workflow_dispatch" in triggers

    assert wf.get("permissions") == {"contents": "read"}
    assert wf.get("concurrency", {}).get("cancel-in-progress") is True

    steps = _iter_steps(wf)
    setup_py = next(
        (s for s in steps if str(s.get("uses", "")).startswith("actions/setup-python@")),
        None,
    )
    assert setup_py is not None
    assert str(setup_py.get("with", {}).get("python-version")) == "3.12"
    assert setup_py.get("with", {}).get("cache") == "pip"

    all_runs = "\n".join(str(s.get("run", "")) for s in steps)
    assert "requirements.txt" in all_runs
    assert "pytest -v" in all_runs
    assert "site/generate.py" in all_runs
    assert "scripts/enrich_beans.py --dry-run" in all_runs


def test_update_catalog_workflow_structure_and_guard_rails() -> None:
    wf = _load_workflow(UPDATE_WORKFLOW)
    triggers = _get_triggers(wf)

    schedules = triggers.get("schedule") or []
    assert any(item.get("cron") == "0 1 * * *" for item in schedules)

    inputs = triggers["workflow_dispatch"]["inputs"]
    assert inputs["dry_run"]["type"] == "boolean"
    assert inputs["dry_run"]["default"] is False
    assert inputs["enrich_limit"]["type"] == "string"
    assert str(inputs["enrich_limit"]["default"]) == "50"

    assert wf.get("permissions") == {"contents": "write"}
    assert wf.get("concurrency") == {
        "group": "catalog-update",
        "cancel-in-progress": False,
    }

    steps = _iter_steps(wf)
    all_runs = "\n".join(str(s.get("run", "")) for s in steps)

    for script_name in (
        "scripts/fetch_roasters.py",
        "scripts/fetch_images.py",
        "scripts/fetch_ecofarm.py",
        "scripts/green_beans.py",
        "scripts/enrich_beans.py",
        "site/generate.py",
    ):
        assert script_name in all_runs

    # Guard rails validate JSON and minimum roasted/green counts before deploy.
    assert "MIN_ROASTED = 20" in all_runs
    assert "MIN_GREEN = 100" in all_runs
    assert "gh-pages" in all_runs

    # Optional enrichment step receives keys & provider safely via env.
    enrich_step = next(
        (s for s in steps if "scripts/enrich_beans.py" in str(s.get("run", ""))),
        None,
    )
    assert enrich_step is not None
    enrich_env = enrich_step.get("env") or {}
    assert "secrets.GOOGLE_API_KEY" in str(enrich_env.get("GOOGLE_API_KEY", ""))
    assert "secrets.OPENAI_API_KEY" in str(enrich_env.get("OPENAI_API_KEY", ""))
    assert "vars.LLM_PROVIDER" in str(enrich_env.get("LLM_PROVIDER", ""))
    assert "inputs.enrich_limit" in str(enrich_env.get("ENRICH_LIMIT", ""))
    assert "inputs.dry_run" in str(enrich_env.get("DRY_RUN", ""))


@pytest.mark.parametrize("workflow_path", [CI_WORKFLOW, UPDATE_WORKFLOW])
def test_workflow_security_hygiene(workflow_path: Path) -> None:
    wf = _load_workflow(workflow_path)
    steps = _iter_steps(wf)

    for step in steps:
        uses = step.get("uses")
        if uses:
            assert "@" in uses, f"Action {uses} must be pinned to a version tag"
            _, ref = uses.rsplit("@", 1)
            assert ref not in ("main", "master", "latest"), (
                f"Action {uses} must not use mutable branch ref '{ref}'"
            )

        run_block = step.get("run")
        if run_block:
            matches = EXPRESSION_RE.findall(str(run_block))
            assert not matches, (
                f"Found raw GitHub expression(s) {matches} inside run: block in "
                f"{workflow_path.name}; pass values through env: instead"
            )
            assert not SECRET_PRINT_RE.search(str(run_block)), (
                f"Potential secret echo detected in {workflow_path.name}"
            )


def test_update_all_script_is_portable_and_keeps_guard_rails() -> None:
    content = UPDATE_SCRIPT.read_text(encoding="utf-8")
    assert "/root/projects/mind-the-terroir" not in content
    assert "SCRIPT_DIR=" in content
    assert "git -C" in content and "rev-parse --show-toplevel" in content
    assert '"$ROASTED" -lt 20' in content
    assert '"$GREEN" -lt 100' in content


def test_deploy_script_publishes_every_page_without_touching_checkout(tmp_path: Path) -> None:
    import os
    import shutil
    import subprocess

    env = {
        **{k: v for k, v in os.environ.items() if not k.startswith("GIT_")},
        "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.com",
        "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.com",
    }

    def git(*args: str, cwd: Path) -> str:
        return subprocess.run(
            ["git", *args], cwd=cwd, env=env, check=True, capture_output=True, text=True
        ).stdout.strip()

    remote, repo = tmp_path / "remote.git", tmp_path / "repo"
    git("init", "-q", "--bare", str(remote), cwd=tmp_path)
    (repo / "scripts").mkdir(parents=True)
    shutil.copy(ROOT / "scripts" / "deploy_pages.sh", repo / "scripts")
    (repo / ".gitignore").write_text("site/dist/\n")
    git("init", "-q", "-b", "main", cwd=repo)
    git("remote", "add", "origin", str(remote), cwd=repo)
    git("add", ".", cwd=repo)
    git("commit", "-q", "-m", "start", cwd=repo)
    head = git("rev-parse", "HEAD", cwd=repo)

    script = ["bash", "scripts/deploy_pages.sh", "gh-pages"]
    assert subprocess.run(script, cwd=repo, env=env, capture_output=True).returncode != 0

    pages = ["index.html", "coffees/index.html", "green/index.html", "roasters/index.html", "id/index.html"]
    for name in pages:
        target = repo / "site" / "dist" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(name)
    subprocess.run(script, cwd=repo, env=env, check=True)

    published = git("ls-tree", "-r", "--name-only", "gh-pages", cwd=remote).splitlines()
    assert sorted(published) == sorted(pages)
    assert git("rev-parse", "HEAD", cwd=repo) == head
    assert git("status", "--porcelain", cwd=repo) == ""
    assert subprocess.run([*script[:2], "main"], cwd=repo, env=env).returncode != 0
