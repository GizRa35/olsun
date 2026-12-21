# Uygulama ikonu: adaçayı zeminde bantlı polaroid, içinde yükselen güneş ve kiraz rengi kalp
import subprocess, tempfile, os, asyncio
from playwright.async_api import async_playwright
POL='''<g transform="rotate(-6 512 520)"><rect x="{x}" y="{y}" width="600" height="700" rx="14" fill="#24382B" opacity=".16" transform="translate(10 18)"/><rect x="{x}" y="{y}" width="600" height="700" rx="14" fill="#fff"/>
<svg x="{px}" y="{py}" width="520" height="500" viewBox="0 0 200 192" preserveAspectRatio="xMidYMid slice"><rect width="200" height="192" fill="#8FCBE0"/><circle cx="100" cy="96" r="44" fill="#F2C14E"/><path d="M0 116Q50 84 100 112T200 100V192H0Z" fill="#E9826B"/><path d="M0 146Q70 112 200 150V192H0Z" fill="#35513F"/></svg>
<path d="M{cx} {cy}c-46-28-40-66-14-64 9 1 13 8 14 14 1-6 5-13 14-14 26-2 32 36-14 64z" fill="#D8504A"/></g>
<g transform="rotate(4 512 200)"><rect x="392" y="{ty}" width="240" height="78" fill="#F2C14E"/><g fill="#FFF1C9"><circle cx="432" cy="{t1}" r="9"/><circle cx="472" cy="{t2}" r="9"/><circle cx="512" cy="{t1}" r="9"/><circle cx="552" cy="{t2}" r="9"/><circle cx="592" cy="{t1}" r="9"/></g></g>'''
def pol(): return POL.format(x=212,y=180,px=252,py=220,cx=512,cy=838,ty=142,t1=168,t2=194)
svg=lambda inner,bg='':f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{bg}{inner}</svg>'
mono='<g transform="rotate(-6 512 512) translate(512 512) scale(.62) translate(-512 -530)"><path fill-rule="evenodd" d="M226 180h572a14 14 0 0 1 14 14v672a14 14 0 0 1-14 14H226a14 14 0 0 1-14-14V194a14 14 0 0 1 14-14zM252 220v500h520V220z" fill="#fff"/><circle cx="512" cy="440" r="110" fill="#fff"/><path d="M252 610q130-90 260-10t260-30v150H252z" fill="#fff"/></g>'
J={'icon':(svg(pol(),'<rect width="1024" height="1024" fill="#BFD0B4"/>'),1024),
 'android-icon-foreground':(svg(f'<g transform="translate(512 512) scale(.64) translate(-512 -520)">{pol()}</g>'),1024),
 'android-icon-monochrome':(svg(mono),1024),'splash-icon':(svg(pol()),1024),'favicon':(svg(pol(),'<rect width="1024" height="1024" fill="#BFD0B4"/>'),64)}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); 
        for n,(s,z) in J.items():
            pg=await b.new_page(viewport={'width':z,'height':z}); await pg.set_content(f'<body style="margin:0"><style>svg:first-of-type{{display:block}}</style><div style="width:{z}px;height:{z}px;zoom:{z/1024}">{s}</div>')
            await pg.screenshot(path=f'assets/{n}.png',omit_background=n not in('icon','favicon')); await pg.close()
        await b.close()
asyncio.run(main())
