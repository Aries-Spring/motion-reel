"""v3: re-render only the shots that changed, in both formats, and splice them into the v2 masters by exact frame.
    python3 tools/patch_v3.py          (run from films/)"""
import glob, json, math, os, subprocess, sys
B = json.load(open('typing/beats.json'))
TS = lambda u: B['offset'] + u * B['period']
F = lambda t: math.ceil((t - 1 / 120) * 60 - 1e-9)        # first frame whose sample time is >= t
SK = '../skills/motion-reel/scripts/render.mjs'
OUT = 'out/typing'
# (name, frame0, frame1 exclusive, formats)
P = [("push", 448, 769, ['16x9']), ("toast", F(TS(48)), F(TS(52)), ['16x9']), ("jacket", F(TS(73)), F(TS(77.5)), ['16x9']),
     ("sky", F(TS(82)), F(TS(85)), ['16x9']), ("hospital", 7536, 7662, ['16x9']), ("bridge", F(TS(180.5)), F(TS(204)), ['16x9', '9x16']),
     ("settings", F(TS(219)), F(TS(228)), ['16x9', '9x16']), ("cupped", F(TS(254)), F(TS(273.5)), ['16x9', '9x16']),
     ("thumbs", F(TS(52)), F(TS(56)), ['16x9']), ("thumbscold", F(TS(135.5)), F(TS(138.5)), ['16x9'])]
SHORT0 = round(123.72 * 60)

def render(name, f0, f1, fmt):
    out = f"{OUT}/v3_{name}_{fmt}.mp4"
    if os.path.exists(out):
        return out
    if name in ('push', 'hospital') and fmt == '16x9':          # already rendered after v2 (range files)
        src = {'push': f'{OUT}/range_7.4667-12.8167.mp4', 'hospital': f'{OUT}/range_125.6-127.7.mp4'}[name]
        os.link(src, out); return out
    a, b = f"{f0 / 60:.6f}", f"{f1 / 60:.6f}"
    subprocess.run(['node', SK, '--film', 'typing', '--format', fmt, '--range', f'{a}:{b}', '--video-only', '--workers', '4'], check=True,
                   stdout=subprocess.DEVNULL)
    got = sorted(glob.glob(f"{OUT}/range{'_9x16' if fmt == '9x16' else ''}_{a.rstrip('0')}*-*.mp4"), key=os.path.getmtime)[-1]
    os.replace(got, out)
    n = int(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', out], capture_output=True, text=True).stdout)
    assert n == f1 - f0, (name, fmt, n, f1 - f0)
    print(f"rendered {name} {fmt}: frames {f0}-{f1} ({n})", flush=True)
    return out

def splice(master, total, patches, out, audio_args):
    """patches: [(f0, f1, file)] in master frame numbers. concat: master | patch | master | ..."""
    patches = sorted(patches)
    ins = ['-i', master] + sum([['-i', p[2]] for p in patches], [])
    segs, labels, cur = [], [], 0
    k = len(patches) + 1
    split = f"[0:v]split={k}" + ''.join(f"[m{i}]" for i in range(k))
    for i, (f0, f1, _) in enumerate(patches):
        segs.append(f"[m{i}]trim=start_frame={cur}:end_frame={f0},setpts=PTS-STARTPTS[a{i}]"); labels.append(f"[a{i}]")
        segs.append(f"[{i + 1}:v]setpts=PTS-STARTPTS[p{i}]"); labels.append(f"[p{i}]")
        cur = f1
    segs.append(f"[m{k - 1}]trim=start_frame={cur}:end_frame={total},setpts=PTS-STARTPTS[z]"); labels.append("[z]")
    fc = ';'.join([split] + segs) + ';' + ''.join(labels) + f"concat=n={len(labels)}:v=1:a=0,format=yuv420p[v]"
    return ins, fc

if __name__ == '__main__':
    files = {}
    for name, f0, f1, fmts in P:
        for fmt in fmts:
            files[(name, fmt)] = render(name, f0, f1, fmt)
    json.dump({f"{k[0]}_{k[1]}": v for k, v in files.items()}, open(f'{OUT}/v3_patches.json', 'w'), indent=1)
    enc = ['-c:v', 'libx264', '-preset', 'medium', '-b:v', '13.5M', '-maxrate', '20M', '-bufsize', '27M', '-pix_fmt', 'yuv420p',
           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
    log = '/tmp/claude-0/-home-user-motion-reel/45d3e46f-1281-5bb5-92e4-57277513c7d9/scratchpad/x264v3'
    # 16:9
    ins, fc = splice(f'{OUT}/video_16x9.mp4', 12870, [(f0, f1, files[(n, '16x9')]) for n, f0, f1, fm in P if '16x9' in fm], None, None)
    na = len(ins) // 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', fc, '-map', '[v]', *enc, '-pass', '1', '-passlogfile', log, '-an', '-f', 'mp4', '/dev/null'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-i', 'typing/audio/source.mp3', '-filter_complex', fc, '-map', '[v]', '-map', f'{na}:a:0', *enc,
                    '-pass', '2', '-passlogfile', log, '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', f'{OUT}/Typing_v4_1080p60.mp4'], check=True)
    print('-> Typing_v4_1080p60.mp4', flush=True)
    # 9:16 short: master frame k = film frame SHORT0 + k
    nshort = int(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f'{OUT}/video_9x16_short.mp4'], capture_output=True, text=True).stdout)
    ins, fc = splice(f'{OUT}/video_9x16_short.mp4', nshort, [(f0 - SHORT0, f1 - SHORT0, files[(n, '9x16')]) for n, f0, f1, fm in P if '9x16' in fm], None, None)
    na = len(ins) // 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-ss', '123.72', '-i', 'typing/audio/source.mp3', '-filter_complex', fc, '-map', '[v]', '-map', f'{na}:a:0',
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                    '-color_range', 'tv', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', f'{OUT}/Typing_v4_short_9x16.mp4'], check=True)
    print('-> Typing_v4_short_9x16.mp4', flush=True)
