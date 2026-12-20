#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
BIN_DIR="${REPO_ROOT}/bin"
DEPS_DIR="${REPO_ROOT}/.deps"

# Pinned to the HowlFrame v0.4.0 release tag commit.
PINNED_HOWLFRAME_REVISION="9961a3c0cfef9445bebf3c424b7d1706c90f41af"

mkdir -p "${BIN_DIR}" "${DEPS_DIR}"

HOWLFRAME_SRC=""

# 1. Explicit developer binary override
if [[ -n "${HOWLFRAME_BIN:-}" && -x "${HOWLFRAME_BIN}" ]]; then
  echo "==> Using explicit HOWLFRAME_BIN: ${HOWLFRAME_BIN}"
  ln -sf "${HOWLFRAME_BIN}" "${BIN_DIR}/howlframe"

# 2. Explicit developer source override (HOWLFRAME_ROOT)
elif [[ -n "${HOWLFRAME_ROOT:-}" && -d "${HOWLFRAME_ROOT}" ]]; then
  echo "==> Using explicit HOWLFRAME_ROOT: ${HOWLFRAME_ROOT}"
  HOWLFRAME_SRC="${HOWLFRAME_ROOT}"

# 3. Bootstrap the verified immutable HowlFrame revision into local dependencies
else
  echo "==> Bootstrapping pinned HowlFrame (${PINNED_HOWLFRAME_REVISION}) into ${DEPS_DIR}/howlframe"
  if [[ ! -d "${DEPS_DIR}/howlframe/.git" ]]; then
    git init "${DEPS_DIR}/howlframe"
  fi
  (
    cd "${DEPS_DIR}/howlframe"
    git fetch --depth 1 https://github.com/howlcipher/howlframe.git "${PINNED_HOWLFRAME_REVISION}"
    git checkout --detach "${PINNED_HOWLFRAME_REVISION}"
  )
  HOWLFRAME_SRC="${DEPS_DIR}/howlframe"
fi

if [[ -n "${HOWLFRAME_SRC}" ]]; then
  echo "==> Building HowlFrame compiler/runtime from ${HOWLFRAME_SRC}..."
  (
    cd "${HOWLFRAME_SRC}"
    go build -o "${BIN_DIR}/howlframe" howlframe.go
  )
fi

echo "==> Verifying HowlFrame binary and version..."
VERSION_OUT="$("${BIN_DIR}/howlframe" --version)"
echo "${VERSION_OUT}"
if ! echo "${VERSION_OUT}" | grep -q "HowlFrame 0\.4\."; then
  echo "ERROR: HowlFrame binary version incompatible; requires HowlFrame 0.4.x" >&2
  exit 1
fi
echo "==> HowlFrame bootstrap complete. Binary at ${BIN_DIR}/howlframe"
