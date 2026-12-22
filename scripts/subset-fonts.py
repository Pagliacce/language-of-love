"""Recorta as fontes Noto só com os caracteres das frases e gera src/fonts.css.
Só é preciso rodar de novo se você ADICIONAR idiomas com alfabetos novos.
Uso: python3 scripts/subset-fonts.py <pasta com node_modules/@fontsource/noto-*>"""
import json, sys, glob, os, io, shutil, unicodedata
from fontTools.ttLib import TTFont
from fontTools import subset
root = os.path.join(os.path.dirname(__file__), '..')
src = sys.argv[1]; fs = os.path.join(src, 'node_modules/@fontsource'); own = fs
out = os.path.join(root, 'src/assets/fonts'); css = []
def face(fam, file, weight, style='normal', rng=None):
    css.append(f"@font-face{{font-family:'{fam}';font-style:{style};font-weight:{weight};font-display:swap;src:url(./assets/fonts/{file}) format('woff2');" + (f"unicode-range:{rng};" if rng else '') + '}')
R = {'latin':'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122',
 'latin-ext':'U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+1EF2-1EFF',
 'cyrillic':'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116','cyrillic-ext':'U+0460-048F,U+0492-04AF,U+04B2-052F',
 'vietnamese':'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9'}
for w, st in ((600,'normal'),(500,'italic')):
    for k in ('latin','latin-ext','cyrillic','cyrillic-ext','vietnamese'):
        f = f'cormorant-garamond-{k}-{w}-{st}.woff2'
        shutil.copy(f'{own}/cormorant-garamond/files/{f}', out); face('Cormorant Garamond', f, w, st, R[k])
for fam, pk, w in (('Space Grotesk','space-grotesk',500),('JetBrains Mono','jetbrains-mono',400)):
    f = f'{pk}-latin-{w}-normal.woff2'; shutil.copy(f'{own}/{pk}/files/{f}', out); face(fam, f, w)
have = set()
for k in ('latin','latin-ext','cyrillic','cyrillic-ext','vietnamese'):
    have |= set(TTFont(f'{out}/cormorant-garamond-{k}-600-normal.woff2').getBestCmap())
need = {ord(c) for l in json.load(open(f'{root}/src/data/languages.json')) for c in l['phrase']} - have
order = ['kr','jp','sc','tc','devanagari','bengali','tamil','telugu','kannada','malayalam','gujarati','gurmukhi','oriya','sinhala','khmer','lao','thai','myanmar','armenian','georgian','ethiopic','hebrew','ARABIC','SERIF']
for s in order:
    d = {'ARABIC':'noto-naskh-arabic','SERIF':'noto-serif'}.get(s, 'noto-serif-'+s)
    for f in sorted(glob.glob(f'{fs}/{d}/files/*-600-normal.woff2')):
        ft = TTFont(f); got = need & set(ft.getBestCmap())
        if not got: continue
        o = subset.Options(); o.layout_features=['*']; o.flavor='woff2'; o.notdef_outline=True
        sb = subset.Subsetter(o); sb.populate(unicodes=got | {0x20,0x200c,0x200d,0x25cc}); sb.subset(ft)
        name = os.path.basename(f).replace('-600-normal','')
        ft.flavor='woff2'; ft.save(f'{out}/{name}')
        face('Love Scripts', name, 600, rng=','.join(f'U+{c:X}' for c in sorted(got))); need -= got
open(f'{root}/src/fonts.css','w').write('/* Gerado por scripts/subset-fonts.py */\n' + '\n'.join(css) + '\n')
print('sem fonte:', [f'U+{c:X} {chr(c)} {unicodedata.name(chr(c),"?")}' for c in need])
