#!/usr/bin/env bash
# Crea i pacchetti Linux (RPM + AppImage) in dist/.
#
# Uso: ./build.sh [--install] [versione]
# --install: dopo la build installa l'RPM (chiede sudo). L'AppImage resta in dist/.
#
# Versione: <base upstream>-fork.<N>, es. 1.12.0-fork.1 (semver non ammette
# quattro numeri). La base sta in .release-base. Senza argomento crea una
# build locale: 1.12.0-fork.1.local.abc1234
set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
fi

INSTALL=0
if [[ "${1:-}" == "--install" ]]; then
  INSTALL=1
  shift
fi

for cmd in node pnpm rpmbuild; do
  command -v "$cmd" >/dev/null || { echo "Manca: $cmd" >&2; exit 1; }
done

if [[ -n "${1:-}" ]]; then
  VERSION="$1"
else
  if [[ -f .release-base ]]; then
    BASE=$(tr -d '[:space:]' < .release-base)
  else
    BASE=$(node -p 'require("./desktop/package.json").version')
  fi
  LAST=$(git tag -l "v$BASE-fork.*" | sed -n 's/.*-fork\.\([0-9]\+\)$/\1/p' | sort -n | tail -1)
  VERSION="$BASE-fork.$(( ${LAST:-0} + 1 )).local.$(git rev-parse --short HEAD)"
fi
if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "Versione non valida: $VERSION" >&2
  exit 1
fi

# Listen Together per ora non serve: indirizzo finto, come fa la CI originale
export VITE_PARTY_SERVER_URL="${VITE_PARTY_SERVER_URL:-https://party.example.com}"

pnpm install --frozen-lockfile
rm -rf desktop/release dist
pnpm --filter @bitchord/desktop build:app
pnpm --filter @bitchord/desktop exec electron-builder \
  --linux AppImage rpm --publish never \
  -c.extraMetadata.version="$VERSION"

mkdir -p dist
cp desktop/release/*.AppImage desktop/release/*.rpm dist/
ls -lh dist
echo "Build $VERSION completata"

if (( INSTALL )); then
  # Va bene anche per reinstallare la stessa versione o tornare indietro
  sudo rpm -Uvh --replacepkgs --oldpackage dist/*.rpm
  command -v kbuildsycoca6 >/dev/null && kbuildsycoca6 >/dev/null 2>&1 || true
fi
