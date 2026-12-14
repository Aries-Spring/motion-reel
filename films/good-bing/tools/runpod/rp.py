# Local driver for RunPod (GraphQL via the environment's injected credential) + the pod agent.
#   rp.py create <gpuTypeId> [image]   rp.py status   rp.py ping   rp.py run '<cmd>' [cwd]   rp.py wait <id>
#   rp.py upload <tar.gz> <dir>        rp.py get <remote> <local>   rp.py terminate   rp.py gpus
import json, os, sys, time, secrets, base64, urllib.request
ST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.state.json')   # git-ignored: pod id + agent token
GQL = 'https://api.runpod.io/graphql'
def state(): return json.load(open(ST)) if os.path.exists(ST) else {}
def save(s): json.dump(s, open(ST, 'w')); os.chmod(ST, 0o600)
def gql(q, v=None):
    req = urllib.request.Request(GQL, json.dumps({'query': q, 'variables': v or {}}).encode(), {'content-type': 'application/json'})
    d = json.load(urllib.request.urlopen(req, timeout=60))
    if d.get('errors'): raise SystemExit(json.dumps(d['errors'])[:2000])
    return d['data']
def agent(path, data=None, method=None, raw=False, timeout=120, headers=None):
    s = state(); url = f"https://{s['pod']}-8000.proxy.runpod.net{path}"
    h = {'X-Agent-Token': s['token']}; h.update(headers or {})
    req = urllib.request.Request(url, data, h, method=method)
    r = urllib.request.urlopen(req, timeout=timeout)
    return r if raw else json.load(r)
cmd = sys.argv[1]
if cmd == 'create':
    gpu = sys.argv[2]; image = sys.argv[3] if len(sys.argv) > 3 else 'node:22-bookworm'
    tok = secrets.token_hex(24); code = base64.b64encode(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'agent.py'), 'rb').read()).decode()
    q = '''mutation($i: PodFindAndDeployOnDemandInput) { podFindAndDeployOnDemand(input: $i) { id machineId imageName } }'''
    i = {'cloudType': os.environ.get('RP_CLOUD', 'SECURE'), 'gpuCount': 1, 'volumeInGb': 0, 'containerDiskInGb': int(os.environ.get('RP_DISK', '40')),
         'minVcpuCount': int(os.environ.get('RP_VCPU', '8')), 'minMemoryInGb': 24, 'gpuTypeId': gpu, 'name': 'good-bing-render', 'imageName': image,
         'dockerArgs': "bash -c 'echo $AGENT_B64 | base64 -d > /agent.py && exec python3 /agent.py'", 'ports': '8000/http',
         'env': [{'key': 'AGENT_TOKEN', 'value': tok}, {'key': 'AGENT_B64', 'value': code}, {'key': 'NVIDIA_DRIVER_CAPABILITIES', 'value': 'all'}]}
    d = gql(q, {'i': i})['podFindAndDeployOnDemand']; save({'pod': d['id'], 'token': tok}); print(json.dumps(d))
elif cmd == 'status':
    s = state(); print(json.dumps(gql('query($p: PodFilter) { pod(input: $p) { id desiredStatus lastStatusChange costPerHr vcpuCount memoryInGb machine { gpuDisplayName } runtime { uptimeInSeconds gpus { id gpuUtilPercent } } } }', {'p': {'podId': s['pod']}})))
elif cmd == 'balance': print(json.dumps(gql('query { myself { clientBalance currentSpendPerHr pods { id name desiredStatus costPerHr } } }')))
elif cmd == 'ping':
    for k in range(int(sys.argv[2]) if len(sys.argv) > 2 else 1):
        try: print(agent('/ping', timeout=10)); break
        except Exception as e: print('waiting', type(e).__name__, str(e)[:80]); time.sleep(10)
elif cmd == 'run': print(json.dumps(agent('/run', json.dumps({'cmd': sys.argv[2], 'cwd': sys.argv[3] if len(sys.argv) > 3 else '/'}).encode(), 'POST', headers={'content-type': 'application/json'})))
elif cmd == 'wait':
    i, pos = sys.argv[2], 0; quiet = len(sys.argv) > 3
    while True:
        d = agent(f'/job?id={i}&from={pos}'); pos += len(d['log'].encode())
        if d['log'] and not quiet: sys.stdout.write(d['log']); sys.stdout.flush()
        if d['done']: print(f'\n[job {i} exit {d["code"]}]'); sys.exit(0 if d['code'] == 0 else 1)
        time.sleep(5)
elif cmd == 'tail':
    d = agent(f'/job?id={sys.argv[2]}&from={sys.argv[3] if len(sys.argv) > 3 else 0}'); print(d['log'][-int(os.environ.get('N', '3000')):]); print('done', d['done'], d['code'])
elif cmd == 'upload':
    data = open(sys.argv[2], 'rb').read(); print(agent(f'/upload?dir={sys.argv[3]}', data, 'PUT', timeout=900, headers={'Content-Length': str(len(data))}))
elif cmd == 'get':
    r = agent(f'/file?path={sys.argv[2]}', raw=True, timeout=1800)
    with open(sys.argv[3], 'wb') as f:
        while True:
            b = r.read(1 << 20)
            if not b: break
            f.write(b)
    print('got', os.path.getsize(sys.argv[3]))
elif cmd == 'terminate':
    s = state(); print(gql('mutation($p: PodTerminateInput) { podTerminate(input: $p) }', {'p': {'podId': s['pod']}})); 
elif cmd == 'gpus':
    print(json.dumps(gql('query { gpuTypes { id lowestPrice(input:{gpuCount:1}) { uninterruptablePrice stockStatus } } }'))[:3000])
