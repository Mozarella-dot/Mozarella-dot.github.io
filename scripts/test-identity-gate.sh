#!/usr/bin/env bash
# Pruebas del gate de identidad. Crea repositorios temporales con casos limpios
# y sucios, y comprueba que el gate acierte en cada uno.
#
# Uso: bash scripts/test-identity-gate.sh
set -uo pipefail

GATE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/check-identity.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

HANDLE="Mozarella-dot"
NOREPLY="296101588+Mozarella-dot@users.noreply.github.com"

passed=0
failed=0

new_repo() {
  local dir="$TMP/$1"
  mkdir -p "$dir"
  git -C "$dir" init -q -b main
  printf '%s\n' "$dir"
}

clean_commit() {
  git -C "$1" -c "user.name=$HANDLE" -c "user.email=$NOREPLY" \
    commit -q --allow-empty -m "commit limpio"
}

expect_ok() {
  local name="$1" dir="$2" out
  if out=$(cd "$dir" && bash "$GATE" 2>&1); then
    passed=$((passed + 1))
    printf 'OK      %s\n' "$name"
  else
    failed=$((failed + 1))
    printf 'FALLA   %s  (se esperaba éxito)\n%s\n' "$name" "$out"
  fi
}

expect_fail() {
  local name="$1" dir="$2" pattern="$3" out
  out=$(cd "$dir" && bash "$GATE" 2>&1)
  if [[ $? -ne 0 && "$out" == *"$pattern"* ]]; then
    passed=$((passed + 1))
    printf 'OK      %s\n' "$name"
  else
    failed=$((failed + 1))
    printf 'FALLA   %s  (se esperaba fallo con «%s»)\n%s\n' "$name" "$pattern" "$out"
  fi
}

# 1. Repositorio sin commits: no es una fuga, es un estado válido.
d=$(new_repo sin-commits)
expect_ok "repo sin commits" "$d"

# 2. Historial limpio.
d=$(new_repo limpio)
clean_commit "$d"
expect_ok "historial con identidad noreply" "$d"

# 3. Autor con correo personal.
d=$(new_repo autor-gmail)
git -C "$d" -c "user.name=$HANDLE" -c "user.email=persona@$(printf 'gmail.com')" \
  commit -q --allow-empty -m "sucio"
expect_fail "detecta correo de autor" "$d" "email de autor"

# 4. Autor con nombre real.
d=$(new_repo autor-nombre)
git -C "$d" -c "user.name=Nombre Real" -c "user.email=$NOREPLY" \
  commit -q --allow-empty -m "sucio"
expect_fail "detecta nombre real" "$d" "nombre de autor"

# 5. Correo ajeno dentro de un archivo versionado.
d=$(new_repo archivo-correo)
clean_commit "$d"
# El correo se arma en tiempo de ejecución: si quedara literal, el propio gate
# lo marcaría en este archivo.
printf 'contacto: %s@%s\n' persona gmail.com >"$d/nota.md"
git -C "$d" -c "user.name=$HANDLE" -c "user.email=$NOREPLY" add nota.md
git -C "$d" -c "user.name=$HANDLE" -c "user.email=$NOREPLY" \
  commit -q -m "nota"
expect_fail "detecta correo en archivo" "$d" "correo en archivo versionado"

# 6. Ruta absoluta del equipo.
d=$(new_repo ruta-absoluta)
clean_commit "$d"
printf 'ruta: /%s/%s/Proyectos/x\n' home metabox >"$d/nota.md"
git -C "$d" -c "user.name=$HANDLE" -c "user.email=$NOREPLY" add nota.md
git -C "$d" -c "user.name=$HANDLE" -c "user.email=$NOREPLY" \
  commit -q -m "nota"
expect_fail "detecta ruta absoluta" "$d" "ruta absoluta del equipo"

printf '\n%d prueba(s) superadas, %d fallida(s).\n' "$passed" "$failed"
[[ "$failed" -eq 0 ]] || exit 1
