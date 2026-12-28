#!/bin/bash
# Removes Pixpaw from a Mac. Used by the app and by "Uninstall Pixpaw.app".
# Options: --wait <pid>  --ollama  --pictures  --window (shows a bar). Prints what could not be deleted.
data="$HOME/Library/Application Support/Pixpaw"; info="$data/install.txt"
ollama=no; pictures=no; pid=""; window=no; here="$(cd "$(dirname "$0")" && pwd)"
while [ $# -gt 0 ]; do case "$1" in --ollama) ollama=yes;; --pictures) pictures=yes;; --window) window=yes;; --wait) pid="$2"; shift;; esac; shift; done
get() { [ -f "$info" ] && sed -n "s/^$1=//p" "$info"; }
lang="$(get lang)"; status=""
if [ "$window" = yes ] && [ -f "$here/progress.js" ]; then
  status="$(mktemp -t pixpaw-status)"; echo "0|" > "$status"
  /usr/bin/osascript -l JavaScript "$here/progress.js" "$status" "${lang:-en}" >/dev/null 2>&1 &
fi
step() { [ -z "$status" ] && return 0; if [ "$lang" = de ]; then echo "$1|$2" > "$status"; else echo "$1|$3" > "$status"; fi; sleep 0.6; }
gone() { [ -e "$1" ] || return 0; rm -rf "$1" 2>/dev/null; [ -e "$1" ] && echo "$1"; return 0; }
# Only something that is called like Pixpaw itself, never a mounted DMG.
apps="$(get exe; echo /Applications/Pixpaw.app; echo "$HOME/Applications/Pixpaw.app")"; models="$(get model)"

step 5 "Pixpaw wird beendet" "Closing Pixpaw"
if [ -n "$pid" ]; then for _ in $(seq 1 40); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done; fi
pkill -x Pixpaw; sleep 1

step 20 "KI-Modelle werden gelöscht" "Deleting the AI models"
bin=""; for b in "$data/Ollama.app/Contents/Resources/ollama" /Applications/Ollama.app/Contents/Resources/ollama "$HOME/Applications/Ollama.app/Contents/Resources/ollama" /opt/homebrew/bin/ollama /usr/local/bin/ollama; do [ -x "$b" ] && bin="$b" && break; done
if [ "$ollama" = no ] && [ -n "$bin" ] && [ -n "$models" ]; then
  server=""; curl -s -m 2 http://127.0.0.1:11434/api/version >/dev/null || { "$bin" serve >/dev/null 2>&1 & server=$!; sleep 5; }
  echo "$models" | grep -E '^[A-Za-z0-9._:/-]+$' | while read -r m; do "$bin" rm "$m" >/dev/null 2>&1 </dev/null; done
  [ -n "$server" ] && kill "$server" 2>/dev/null
fi
pkill -f "$data/" 2>/dev/null
step 45 "Die App wird gelöscht" "Deleting the app"
echo "$apps" | sort -u | while read -r a; do case "$a" in /Volumes/*) ;; */Pixpaw.app) pkill -f "$a/Contents/Resources/speech/" 2>/dev/null; gone "$a";; esac; done
if [ "$ollama" = yes ]; then
  step 65 "Ollama wird entfernt" "Removing Ollama"
  osascript -e 'tell application "Ollama" to quit' >/dev/null 2>&1; pkill -x Ollama; pkill -x ollama; sleep 1
  gone /Applications/Ollama.app; gone "$HOME/Applications/Ollama.app"; gone "$HOME/.ollama"; gone "$HOME/Library/Application Support/Ollama"
  [ -L /usr/local/bin/ollama ] && gone /usr/local/bin/ollama
fi
step 85 "Stimmen, Chats und Einstellungen werden gelöscht" "Deleting voices, chats and settings"
[ "$pictures" = yes ] && gone "$HOME/Pictures/Pixpaw"
for f in Caches/app.pixpaw.pet Caches/Pixpaw HTTPStorages/app.pixpaw.pet Preferences/app.pixpaw.pet.plist "Saved Application State/app.pixpaw.pet.savedState" Logs/Pixpaw; do gone "$HOME/Library/$f"; done
defaults delete app.pixpaw.pet >/dev/null 2>&1
tccutil reset All app.pixpaw.pet >/dev/null 2>&1
gone "$data"
if [ -n "$status" ]; then echo "done|" > "$status"; sleep 5; rm -f "$status"; fi
exit 0
