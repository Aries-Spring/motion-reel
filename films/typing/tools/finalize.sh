#!/usr/bin/env bash
# Mux and verify the deliverables. Run from films/:  bash typing/tools/finalize.sh
#   16:9 : picture + the supplied MP3, stream-copied (bit-exact audio, never re-encoded)
#   9:16 : the bridge (123.72 s) to the end, with the song from 123.72 s (AAC 320k: a sample-accurate cut)
set -euo pipefail
OUT=out/typing
SRC=typing/audio/source.mp3
B0=123.72

if [ -f "$OUT/video_16x9.mp4" ]; then
  ffmpeg -v error -y -i "$OUT/video_16x9.mp4" -i "$SRC" -map 0:v:0 -map 1:a:0 -c:v copy -c:a copy -movflags +faststart "$OUT/final.mp4"
  echo "-> $OUT/final.mp4"
fi
if [ -f "$OUT/video_9x16_short.mp4" ]; then
  DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/video_9x16_short.mp4")
  ffmpeg -v error -y -i "$OUT/video_9x16_short.mp4" -ss "$B0" -i "$SRC" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -t "$DUR" -movflags +faststart "$OUT/final_9x16.mp4"
  echo "-> $OUT/final_9x16.mp4"
fi

for f in "$OUT/final.mp4" "$OUT/final_9x16.mp4"; do
  [ -f "$f" ] || continue
  echo "== $f"
  ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels -of compact "$f"
done
# the audio in final.mp4 must be the source MP3's own packets, byte for byte (a whole-file hash differs only by the
# MP3 container header the remux writes)
if [ -f "$OUT/final.mp4" ]; then
  a=$(ffmpeg -v error -i "$SRC" -map 0:a:0 -c copy -f framemd5 - | grep -v '^#' | awk -F, '{print $6}' | sha256sum | cut -c1-16)
  b=$(ffmpeg -v error -i "$OUT/final.mp4" -map 0:a:0 -c copy -f framemd5 - | grep -v '^#' | awk -F, '{print $6}' | sha256sum | cut -c1-16)
  echo "audio packets sha256: source $a / final $b $( [ "$a" = "$b" ] && echo '(identical: untouched)' || echo '(DIFFERENT)')"
fi
