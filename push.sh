#!/usr/bin/env bash
# Сохраняет изменения в GitHub. Запуск: bash push.sh "что изменил" [файлы...]
set -euo pipefail
cd "$(dirname "$0")"

MSG="${1:-update}"
if [ "$#" -gt 0 ]; then
  shift
fi

BRANCH="$(git branch --show-current)"
if [ "$BRANCH" != "main" ]; then
  echo "ожидалась ветка main, сейчас: ${BRANCH:-HEAD}" >&2
  exit 1
fi

if [ "$#" -gt 0 ]; then
  git add -- "$@"
fi

if git diff --cached --quiet; then
  echo "нет индексированных изменений для коммита. Добавь файлы через git add или передай их аргументами." >&2
  git status --short
  exit 1
fi

git commit -m "$MSG"
git push origin main
echo "готово: https://qualbyyy.github.io/qplate/ (обновится через минуту)"
