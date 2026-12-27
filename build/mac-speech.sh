#!/bin/bash
# Builds Piper and whisper.cpp for this Mac into vendor/mac, because there are
# no complete ready-made versions. Needs Xcode's tools and cmake.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; out="$root/vendor/mac"; tmp="$(mktemp -d)"
export MACOSX_DEPLOYMENT_TARGET=12.0 CMAKE_POLICY_VERSION_MINIMUM=3.5
rm -rf "$out"; mkdir -p "$out/piper"

git clone -q --depth 1 -b v1.8.5 https://github.com/ggml-org/whisper.cpp "$tmp/whisper"
cmake -S "$tmp/whisper" -B "$tmp/whisper/b" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_METAL_EMBED_LIBRARY=ON -DGGML_NATIVE=OFF -DWHISPER_BUILD_TESTS=OFF > /dev/null
cmake --build "$tmp/whisper/b" -j 4 --target whisper-server > /dev/null
cp "$tmp/whisper/b/bin/whisper-server" "$out/"

git clone -q --depth 1 -b 2023.11.14-2 https://github.com/rhasspy/piper "$tmp/piper"
cmake -S "$tmp/piper" -B "$tmp/piper/b" -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$tmp/piper/i" > /dev/null
cmake --build "$tmp/piper/b" --config Release > "$tmp/piper.log" 2>&1 || { tail -60 "$tmp/piper.log"; exit 1; }
cp "$tmp/piper/b/piper" "$out/piper/"
find "$tmp/piper/b" -name '*.dylib' -not -path '*dSYM*' \( -type f -o -type l \) -exec cp -a {} "$out/piper/" \; 2>/dev/null || true
data="$(find "$tmp/piper/b" -type d -name espeak-ng-data -path '*share*' | head -1)"; cp -R "${data:-$(find "$tmp/piper/b" -type d -name espeak-ng-data | head -1)}" "$out/piper/"
# Look for the libraries next to the program.
install_name_tool -add_rpath @executable_path "$out/piper/piper" 2>/dev/null || true
for f in "$out"/piper/*.dylib; do [ -L "$f" ] || install_name_tool -add_rpath @loader_path "$f" 2>/dev/null || true; done
cp "$tmp/whisper/LICENSE" "$out/LICENSE-whisper.cpp"; cp "$tmp/piper/LICENSE.md" "$out/LICENSE-piper"
codesign --force -s - "$out"/piper/*.dylib "$out/piper/piper" "$out/whisper-server"
file "$out/piper/piper" "$out/whisper-server"; otool -L "$out/piper/piper"; ls -la "$out/piper"
echo '1, 2, 3.' | "$out/piper/piper" --version || true
