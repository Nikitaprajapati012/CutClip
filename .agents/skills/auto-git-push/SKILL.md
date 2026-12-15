---
name: auto-git-push
description: >-
  Use when asked to commit and push changes for CutClip, or during the scheduled
  daily 7:00 PM auto-sync run. Skips cleanly if the user already committed and
  pushed manually.
---

# CutClip Auto Git Commit & Push

Safely synchronizes `/Users/nikita/Documents/Data/Nikita/Projects/CutClip` with its configured tracking remote (`origin/main` or the active branch upstream).

## Workflow

1. **Inspect Repository State**:
   Run in `/Users/nikita/Documents/Data/Nikita/Projects/CutClip`:
   - `git status --short`
   - `git branch -vv`
   - `git rev-list --count @{u}..HEAD`
2. **Skip If Already Pushed Manually**:
   If `git status --short` produces no output **and** `git rev-list --count @{u}..HEAD` is `0`, the user has already committed and pushed manually. Stop immediately and report that the branch is already clean and up to date with its remote.
3. **Safety Check Before Staging**:
   If there are untracked files (`??`), verify none are secrets or local build artifacts (`.env`, `*.keystore`, `*.jks`, `local.properties`, `node_modules/`, `.venv/`, `build/`). Do not stage sensitive or generated binary artifacts.
4. **Stage and Commit Uncommitted Changes**:
   If `git status --short` is non-empty:
   - Summarize modified areas with `git diff --stat`
   - Stage changes with `git add -A`
   - Commit with a concise, descriptive message (e.g., `chore(sync): auto-commit pending CutClip updates`)
5. **Push to Tracking Remote**:
   Verify local commits exist ahead of upstream (`git rev-list --count @{u}..HEAD` > 0) and push via `git push`.
6. **Verify Clean Sync**:
   Run `git status --short` and `git branch -vv` to confirm a clean working tree and zero unpushed commits.
