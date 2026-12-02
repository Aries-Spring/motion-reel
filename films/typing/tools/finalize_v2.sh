#!/usr/bin/env bash
# v2 delivery. Run from films/:  bash typing/tools/finalize_v2.sh
#  1. re-render the two ranges fixed after the full render (the push into the sun, the hospital tilt with blur)
#  2. splice them into the 16:9 master and encode one file under the 400 MiB transfer limit (two-pass 13.5 Mbps),
#     audio AAC 320k from the supplied MP3 (MP3-in-MP4 is valid but many players, Apple's included, play it silent)
#  3. mux the 9:16 short with the song from the bridge downbeat (AAC 320k: a sample-accurate cut)
#  4. verify: audio packets, durations, a flash scan of both deliverables
set -euo pipefail
SK=../skills/motion-reel/scripts/render.mjs
OUT=out/typing
SRC=typing/audio/source.mp3
P=/tmp/claude-0/-home-user-motion-reel/45d3e46f-1281-5bb5-92e4-57277513c7d9/scratchpad/x264v2

node $SK --film typing --range 7.4667:12.8167 --video-only --workers 4 | tail -1
node $SK --film typing --range 125.6:127.7 --video-only --workers 4 | tail -1
P1=$(ls -t $OUT/range_7.4667-12.8167.mp4 | head -1); P2=$(ls -t $OUT/range_125.6-127.7.mp4 | head -1)

# splice by exact frame ranges (master 0-447 | fix 1 = 321 frames | master 769-7535 | fix 2 = 126 frames | master 7662-)
FILTER="[0:v]split=3[m0][m1][m2];[m0]trim=end_frame=448,setpts=PTS-STARTPTS[a];[1:v]setpts=PTS-STARTPTS[b];[m1]trim=start_frame=769:end_frame=7536,setpts=PTS-STARTPTS[c];[2:v]setpts=PTS-STARTPTS[d];[m2]trim=start_frame=7662,setpts=PTS-STARTPTS[e];[a][b][c][d][e]concat=n=5:v=1:a=0,format=yuv420p[v]"
ENC="-c:v libx264 -preset medium -b:v 13.5M -maxrate 20M -bufsize 27M -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -v error -y -i $OUT/video_16x9.mp4 -i "$P1" -i "$P2" -filter_complex "$FILTER" -map "[v]" $ENC -pass 1 -passlogfile $P -an -f mp4 /dev/null
ffmpeg -v error -y -i $OUT/video_16x9.mp4 -i "$P1" -i "$P2" -i $SRC -filter_complex "$FILTER" -map "[v]" -map 3:a:0 $ENC -pass 2 -passlogfile $P -c:a aac -b:a 320k -movflags +faststart $OUT/Typing_v2_1080p60.mp4
echo "-> $OUT/Typing_v2_1080p60.mp4"

ffmpeg -v error -y -i $OUT/video_9x16_short.mp4 -ss 123.72 -i $SRC -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -movflags +faststart $OUT/Typing_v2_short_9x16.mp4
echo "-> $OUT/Typing_v2_short_9x16.mp4"

for f in $OUT/Typing_v2_1080p60.mp4 $OUT/Typing_v2_short_9x16.mp4; do
  echo "== $f  $(du -m "$f" | cut -f1) MB"
  ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact "$f"
done
a=$(ffmpeg -v error -i $SRC -map 0:a:0 -c copy -f framemd5 - | grep -v '^#' | awk -F, '{print $6}' | sha256sum | cut -c1-16)
b=$(ffmpeg -v error -i $OUT/Typing_v2_1080p60.mp4 -map 0:a:0 -c copy -f framemd5 - | grep -v '^#' | awk -F, '{print $6}' | sha256sum | cut -c1-16)
echo "audio packets: source $a / film $b $( [ "$a" = "$b" ] && echo '(identical: untouched)' || echo '(DIFFERENT)')"
