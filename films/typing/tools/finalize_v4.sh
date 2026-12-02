#!/usr/bin/env bash
# v4: full renders of both formats, then the deliverables (AAC audio from the supplied MP3, sample-aligned).
# Run from films/:  bash typing/tools/finalize_v4.sh
set -euo pipefail
SK=../skills/motion-reel/scripts/render.mjs; OUT=out/typing; SRC=typing/audio/source.mp3
P=/tmp/claude-0/-home-user-motion-reel/45d3e46f-1281-5bb5-92e4-57277513c7d9/scratchpad/x264v4
node $SK --film typing --format 16x9 --video-only --workers 4 | tail -1
node $SK --film typing --format 9x16 --range 123.72:214.5 --video-only --workers 4 | tail -1
mv $OUT/range_9x16_123.72-214.5.mp4 $OUT/video_9x16_short.mp4
ENC="-c:v libx264 -preset medium -b:v 13.5M -maxrate 20M -bufsize 27M -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -v error -y -i $OUT/video_16x9.mp4 $ENC -pass 1 -passlogfile $P -an -f mp4 /dev/null
ffmpeg -v error -y -i $OUT/video_16x9.mp4 -i $SRC -map 0:v:0 -map 1:a:0 $ENC -pass 2 -passlogfile $P -c:a aac -b:a 320k -movflags +faststart $OUT/Typing_v4_1080p60.mp4
ffmpeg -v error -y -i $OUT/video_9x16_short.mp4 -ss 123.72 -i $SRC -map 0:v:0 -map 1:a:0 -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 320k -movflags +faststart $OUT/Typing_v4_short_9x16.mp4
for f in $OUT/Typing_v4_1080p60.mp4 $OUT/Typing_v4_short_9x16.mp4; do
  echo "== $f $(ls -la $f | awk '{printf "%.1f MiB", $5/1048576}')"
  ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact "$f"
done
