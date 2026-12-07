#!/usr/bin/env bash
# Gate de identidad del repositorio.
#
# Falla si el historial o los archivos versionados pueden asociar el sitio con
# una persona real: correos que no sean el noreply de GitHub, nombres de autor
# distintos del handle, o rutas absolutas del equipo.
#
# Uso:
#   bash scripts/check-identity.sh
#   EXPECTED_HANDLE=otro-handle bash scripts/check-identity.sh
set -uo pipefail

EXPECTED_HANDLE="${EXPECTED_HANDLE:-Mozarella-dot}"
# En el historial, GitHub siempre escribe `<id>+handle@...`.
NOREPLY_AUTHOR_RE="^([0-9]+\\+)?${EXPECTED_HANDLE}@users\\.noreply\\.github\\.com$"
# En documentación se cita la forma con `<id>` como marcador, que deja un `+`
# suelto delante del handle. Se acepta, pero siempre con el mismo dominio.
NOREPLY_FILE_RE="^([0-9]*\\+)?${EXPECTED_HANDLE}@users\\.noreply\\.github\\.com$"
EMAIL_RE='[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'

failures=0
fail() {
  printf 'FALLA  %s\n' "$1"
  failures=$((failures + 1))
}
ok() {
  printf 'OK     %s\n' "$1"
}

if ! command -v git >/dev/null 2>&1; then
  fail "git no está disponible"
  exit 1
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  fail "el directorio actual no es un repositorio git"
  exit 1
fi

# 1. Correos del historial (autor y committer, todas las ramas).
if git rev-parse --verify HEAD >/dev/null 2>&1; then
  while IFS='|' read -r author_email committer_email; do
    [[ -z "${author_email}${committer_email}" ]] && continue
    if ! [[ "$author_email" =~ $NOREPLY_AUTHOR_RE ]]; then
      fail "email de autor fuera de política: ${author_email}"
    fi
    if ! [[ "$committer_email" =~ $NOREPLY_AUTHOR_RE ]]; then
      fail "email de committer fuera de política: ${committer_email}"
    fi
  done < <(git log --all --format='%ae|%ce' | sort -u)

  # 2. Nombres de autor y committer.
  while IFS= read -r name; do
    [[ -z "$name" ]] && continue
    if [[ "$name" != "$EXPECTED_HANDLE" ]]; then
      fail "nombre de autor fuera de política: ${name}"
    fi
  done < <(git log --all --format='%an%n%cn' | sort -u)

  if [[ "$failures" -eq 0 ]]; then
    ok "historial con identidad noreply (${EXPECTED_HANDLE})"
  fi
else
  ok "repositorio sin commits todavía"
fi

# 3. Correos en archivos versionados.
emails=$(git grep -hIEo "$EMAIL_RE" -- . 2>/dev/null | sort -u || true)
if [[ -n "$emails" ]]; then
  found_foreign=0
  while IFS= read -r email; do
    [[ -z "$email" ]] && continue
    [[ "$email" =~ $NOREPLY_FILE_RE ]] && continue
    found_foreign=1
    fail "correo en archivo versionado: ${email}"
  done <<<"$emails"
  [[ "$found_foreign" -eq 0 ]] && ok "sin correos ajenos en archivos versionados"
else
  ok "sin correos ajenos en archivos versionados"
fi

# 4. Rutas absolutas del equipo.
paths=$(git grep -nIE '(/home/[a-z0-9_-]+/|/Users/[A-Za-z0-9_-]+/)' -- . 2>/dev/null || true)
if [[ -n "$paths" ]]; then
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    fail "ruta absoluta del equipo: ${line}"
  done <<<"$paths"
else
  ok "sin rutas absolutas del equipo"
fi

# 5. Archivos binarios o adjuntos sin revisar.
if git ls-files | grep -qE '\.(jpe?g|png|webp|gif|pdf)$'; then
  printf 'AVISO  hay imágenes versionadas: revisar EXIF y datos visibles antes de publicar\n'
fi

if [[ "$failures" -gt 0 ]]; then
  printf '\n%d problema(s) de identidad. No publicar así.\n' "$failures"
  exit 1
fi

printf '\nIdentidad limpia.\n'
