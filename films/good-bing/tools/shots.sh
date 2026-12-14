#!/bin/bash
# Render frames at beats and tile them: tools/shots.sh "<u,u,...>" <name> [cols]   (run from films/)
S=/root/.claude/plugins/synced/253ad01b-6a31-4252-8e76-9024a7baadec_80365bc9-8c22-4a79-9e9a-965e909b0edd/d92346f7-5140-4ddb-b284-a3b42995e5b0/skills/motion-reel
US="$1"; NAME="$2"; COLS="${3:-3}"
TS=$(python3 -c "print(','.join(f'{round((0.1599+float(u)*0.508486)*60)/60:.3f}' for u in '$US'.split(',')))")
node $S/scripts/render.mjs --film good-bing --at $TS --workers ${W:-3} 2>&1 | grep -v "^out/"
python3 - "$TS" "$NAME" "$COLS" <<'PY'
import sys,subprocess
ts=sys.argv[1].split(','); name=sys.argv[2]; cols=int(sys.argv[3]); w,h=640,360
args=[]
for t in ts: args+=['-i',f'out/good-bing/stills/t{float(t):.3f}.png']
n=len(ts)
flt=''.join(f'[{i}:v]scale={w}:{h}[v{i}];' for i in range(n))+''.join(f'[v{i}]' for i in range(n))+(f'xstack=inputs={n}:layout='+'|'.join(f'{(i%cols)*w}_{(i//cols)*h}' for i in range(n))+'[o]' if n>1 else 'null[o]')
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args,'-filter_complex',flt,'-map','[o]',f'/tmp/claude-0/s/065316998196/scratchpad/{name}.png'],check=True)
print(f'/tmp/claude-0/s/065316998196/scratchpad/{name}.png')
PY
