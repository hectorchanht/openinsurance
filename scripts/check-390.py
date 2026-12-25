#!/usr/bin/env python3
"""390 px check of one dissection card, EN + zh, in headless Chrome over CDP (stdlib only).

  python3 scripts/check-390.py <dissection id> [base url]   # default: the live site; http://127.0.0.1:8765/ for a local server

Exit 1 if the card is missing or closed, the page scrolls sideways, an element passes the edge, or a script throws.
Screenshots go to $TMPDIR/oi390_<lang>.png.
"""
import subprocess,json,sys,os,time,urllib.request,socket,base64,struct,tempfile
if len(sys.argv)<2: sys.exit(__doc__)
card="d-"+sys.argv[1]; base=sys.argv[2] if len(sys.argv)>2 else "https://openinsurance.dawnstudio.app/"; bad=[]
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
d=tempfile.mkdtemp(); port=9377
p=subprocess.Popen([C,"--headless=new",f"--remote-debugging-port={port}",f"--user-data-dir={d}","--no-first-run","about:blank"],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL)
try:
    for _ in range(40):
        try: t=[x for x in json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")) if x['type']=='page'][0];break
        except Exception: time.sleep(.25)
    s=socket.create_connection(("127.0.0.1",port),timeout=30);path=t['webSocketDebuggerUrl'].split(str(port),1)[1]
    s.sendall(f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
    f=s.makefile('rb')
    while f.readline().strip(): pass
    n=0;errs=[]
    def recv():
        a,b=f.read(2);L=b&127
        if L==126:L=struct.unpack('>H',f.read(2))[0]
        elif L==127:L=struct.unpack('>Q',f.read(8))[0]
        return json.loads(f.read(L))
    def call(m,**k):
        global n;n+=1;b=json.dumps({"id":n,"method":m,"params":k}).encode();mk=os.urandom(4)
        h=bytes([129])+(bytes([128|len(b)]) if len(b)<126 else bytes([254])+struct.pack('>H',len(b)))
        s.sendall(h+mk+bytes(c^mk[i%4] for i,c in enumerate(b)))
        while True:
            r=recv()
            if r.get('method')=='Runtime.exceptionThrown':errs.append(str(r['params'])[:200])
            if r.get('id')==n:return r.get('result',r)
    call("Runtime.enable");call("Page.enable");call("Emulation.setDeviceMetricsOverride",width=390,height=844,deviceScaleFactor=2,mobile=True)
    for lang in('en','zh'):
        call("Page.navigate",url=f"{base}?lang={lang}#{card}");time.sleep(3)
        js="(()=>{const c=document.getElementById("+json.dumps(card)+""");if(!c)return'no card';const o=[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>391).length;return JSON.stringify({sw:document.documentElement.scrollWidth,open:c.querySelector('details.dx-more').open,over:o,h:c.querySelector('h3')&&c.querySelector('h3').textContent,cards:document.querySelectorAll('[id^=d-]').length,top:Math.round(c.getBoundingClientRect().top)})})()"""
        v=call("Runtime.evaluate",expression=js)['result'].get('value'); print(lang,v)
        try: o=json.loads(v)
        except Exception: o={}
        if not(o.get('sw')==390 and o.get('open') and o.get('over')==0): bad.append(lang)
        open(f"{tempfile.gettempdir()}/oi390_{lang}.png",'wb').write(base64.b64decode(call("Page.captureScreenshot",format="png")['data']))
    print('errors',errs)
finally: p.terminate()
if bad or errs: sys.exit('FAIL '+' '.join(bad))
print('PASS')
