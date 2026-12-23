import os, re, json, base64
import sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
assets={}
for d in ['img','audio','fonts']:
    for dp,_,fs in os.walk(os.path.join(R,d)):
        for f in fs:
            p=os.path.relpath(os.path.join(dp,f),R)
            if f.endswith('.txt') or 'work-sans' in f: continue
            if p in ('img/portraits/marcus-reed.webp','img/portraits/tyler-brooks.webp','img/portraits/jay-carter.webp'): continue
            mime={'webp':'image/webp','mp3':'audio/mpeg','png':'image/png','jpg':'image/jpeg','woff2':'font/woff2'}[f.rsplit('.',1)[1]]
            assets[p]=f'data:{mime};base64,'+base64.b64encode(open(os.path.join(dp,f),'rb').read()).decode()
def sub(text):
    # replace longest paths first
    for p in sorted(assets,key=len,reverse=True): text=text.replace(p,assets[p])
    return text
data={}
for f in sorted(os.listdir(R+'/data')):
    if f.endswith('.json'): data[f[:-5]]=json.loads(sub(open(R+'/data/'+f).read()))
js=''
html=open(R+'/index.html').read()
for name in re.findall(r'<script src="js/([\w.]+)"></script>',html):
    t=open(R+'/js/'+name).read()
    if name=='game.js':
        t=t.replace("await Promise.all(names.map(async n => { const r = await fetch(`data/${n}.json`); D[n] = await r.json(); }));",
                    "if (window.__FME_DATA) names.forEach(n => { D[n] = JSON.parse(JSON.stringify(window.__FME_DATA[n])); }); else await Promise.all(names.map(async n => { const r = await fetch(`data/${n}.json`); D[n] = await r.json(); }));")
        assert '__FME_DATA' in t
    if name=='social.js':
        t=t.replace("const ICON = n => `img/icons/${n}.webp`;","const ICON = n => window.__FME_ICONS[n];")
    js+=f'<script>\n{sub(t)}\n</script>\n'
icons={p.split('/')[-1][:-5]:u for p,u in assets.items() if p.startswith('img/icons/')}
pre='<script>window.__FME_DATA='+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+';window.__FME_ICONS='+json.dumps(icons)+';</script>\n'
html=re.sub(r'(<script src="js/[\w.]+"></script>\n?)+', lambda m: pre+js, html, count=1)
html=re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n','',html)
html=html.replace('href="img/favicon-32.png"','href="'+assets['img/favicon-32.png']+'"')
html=re.sub(r'url\("(fonts/[^"]+)"\)',lambda m:'url("'+assets[m.group(1)]+'")',html)
html=html.replace('src="audio/theme.mp3"','src="'+assets['audio/theme.mp3']+'"')
out=os.path.join(R,'dist','the-fernando-mendoza-experience.html')
open(out,'w').write(html)
left=[m for m in re.findall(r'["\'`(](img/[\w/.-]+|audio/[\w.]+|data/[\w.]+\.json)',html)]
print(os.path.getsize(out)//1024,'KB; unresolved paths:',set(left))
