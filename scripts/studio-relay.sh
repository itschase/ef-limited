#!/usr/bin/env bash
set -euo pipefail

# Run only from the checked-out public intake repository, with the private checkout alongside.
source_repo="$(cd "$1" && pwd)"
dest_start=$(git rev-parse HEAD)
source_start=$(git -C "$source_repo" rev-parse HEAD)
master_sha=$(git rev-parse refs/remotes/origin/master)
initial_master=009cf17f7ee3a02cd861737d06731dc90cd752e3
initial_source=2a6491f11c2b9fb81619ee33fabb4dee1ad54da3
patch="$RUNNER_TEMP/studio-sync.patch"
paths="$RUNNER_TEMP/studio-sync-paths"
bot_name='github-actions[bot]'
bot_email='41898282+github-actions[bot]@users.noreply.github.com'

die() { printf '::error::%s\n' "$1"; exit 1; }
checkpoint() {
  local value
  value=$(git -C "$1" log --first-parent --format="%(trailers:key=$2,valueonly)" | awk 'NF && !found { print; found=1 }')
  printf '%s' "${value:-$3}"
}
assert_ancestor() {
  [[ "$2" =~ ^[0-9a-f]{40}$ ]] && git -C "$1" merge-base --is-ancestor "$2" "$3" ||
    die 'A sync checkpoint is missing or history was rewritten. Neither branch will be forced.'
}
commit_marker() {
  git -C "$1" -c user.name="$bot_name" -c user.email="$bot_email" \
    commit --allow-empty -m "$2" -m "$3"
}
dispatch() { gh workflow run deploy.yml --repo itschase/ef-limited --ref ready-studio; }

# Apply by path: a patch already present (e.g. returning after promotion) is not reapplied.
# Reject conflicts instead of checking out whole files or resolving changes automatically.
apply_paths() {
  local from="$1" to="$2" base="$3" head="$4" direction="$5" path
  shift 5
  git -C "$from" diff --no-renames --name-only -z "$base" "$head" -- "$@" > "$paths"
  while IFS= read -r -d '' path; do
    git -C "$from" diff --no-ext-diff --no-renames --no-color --binary "$base" "$head" -- ":(literal)$path" > "$patch"
    if [[ "$direction" == inbound ]] && grep -aqE '^Binary files |^GIT binary patch|^(new|old|new file|deleted file) mode (100755|120000|160000)|^\+[^+].*(-----BEGIN .*PRIVATE KEY-----|github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{35})' "$patch"; then
      die 'A private-source change contains a binary, link, executable, or credential-like string. Review it manually.'
    fi
    if git -C "$to" apply --check --index "$patch" 2>/dev/null; then
      git -C "$to" apply --index "$patch"
    elif ! git -C "$to" apply --check --index --reverse "$patch" 2>/dev/null; then
      die 'The two repos have overlapping changes. Nothing will be overwritten.'
    fi
  done < "$paths"
  git -C "$to" diff --cached --check
}

last_studio=$(checkpoint . Studio-Source "$initial_source")
last_master=$(checkpoint "$source_repo" EF-Master "$initial_master")
assert_ancestor "$source_repo" "$last_studio" "$source_start"
assert_ancestor . "$last_master" "$master_sha"

# Merge only published, protected master into ready-studio; don't merge from private history.
if ! git merge-base --is-ancestor "$master_sha" HEAD; then
  git -c user.name="$bot_name" -c user.email="$bot_email" merge --no-edit "$master_sha" ||
    die 'master conflicts with ready-studio. Resolve the merge manually.'
fi
if [[ "$last_studio" != "$source_start" ]]; then
  if ! git -C "$source_repo" diff --quiet "$last_studio" "$source_start" -- package.json; then
    [[ "$(git -C "$source_repo" rev-parse "$source_start:package.json")" == "$(git rev-parse "$master_sha:package.json")" ]] ||
      die 'Studio changed package.json. Review dependency intent before importing it.'
  fi
  apply_paths "$source_repo" . "$last_studio" "$source_start" inbound src/web src/shared src/server.ts
  commit_marker . 'Relay AI Studio editor changes' "Studio-Source: $source_start"
fi

# Only promote authored application/build files back to the private Studio app.
# GitHub workflows, plan docs, environment files and repository metadata never travel.
export_paths=(src public package.json .bun-version index.html tsconfig.json vite.config.ts wrangler.toml)
if ! git diff --quiet "$last_master" "$master_sha" -- "${export_paths[@]}"; then
  apply_paths . "$source_repo" "$last_master" "$master_sha" outbound "${export_paths[@]}"
fi
# Both locks come from protected master, but only for an identical staged manifest.
# This also repairs the common case where Studio churned both locks without a package change.
[[ "$(git -C "$source_repo" rev-parse :package.json)" == "$(git rev-parse "$master_sha:package.json")" ]] ||
  die 'The Studio package manifest is not aligned with master; both locks were left untouched.'
for lock in package-lock.json bun.lock; do
  [[ ! -L "$source_repo/$lock" ]] || die 'Unexpected Studio lockfile symlink.'
  if [[ "$(git -C "$source_repo" rev-parse ":$lock")" != "$(git rev-parse "$master_sha:$lock")" ]]; then
    git show "$master_sha:$lock" > "$source_repo/$lock"
    git -C "$source_repo" add -- "$lock"
  fi
done
git -C "$source_repo" diff --cached --check
if ! git -C "$source_repo" diff --cached --quiet || ! git diff --quiet "$last_master" "$master_sha" -- "${export_paths[@]}"; then
  commit_marker "$source_repo" 'Sync approved EF Limited changes' "EF-Master: $master_sha"
fi

# Push the already-reviewed editor intake first, then export master. No force-push.
# If the second push races with Studio, the existing Git lock makes it fail safely.
if [[ "$(git rev-parse HEAD)" != "$dest_start" ]]; then
  git push origin HEAD:refs/heads/ready-studio
  dispatch
else
  # If a prior run pushed before its dispatch failed, retry that dispatch.
  seen=$(gh run list --repo itschase/ef-limited --workflow deploy.yml --branch ready-studio --commit "$dest_start" --limit 1 --json databaseId --jq 'length')
  if [[ "$seen" == 0 ]]; then dispatch; fi
fi
if [[ "$(git -C "$source_repo" rev-parse HEAD)" != "$source_start" ]]; then
  git -C "$source_repo" push origin HEAD:refs/heads/main
fi
printf '%s\n' 'Studio sync checked. Production master was not changed or deployed by this workflow.' >> "$GITHUB_STEP_SUMMARY"
