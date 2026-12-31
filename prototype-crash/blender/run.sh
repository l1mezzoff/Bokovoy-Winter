#!/bin/sh
# Запуск сценария в Blender из Microsoft Store: он возвращает управление раньше, чем закончит, поэтому ждём файл-метку.
# sh run.sh сценарий.py рабочая-папка [аргументы…]
S="$(cygpath -m "$1")";W="$(cygpath -m "$2")";shift 2
rm -f "$W/log.txt" "$W/done.txt"
"$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe" -b --factory-startup -P "$S" -- "$W" "$@"
until [ -f "$W/done.txt" ];do sleep 1;done
cat "$W/log.txt" 2>/dev/null;cat "$W/done.txt"
