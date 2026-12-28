#!/usr/bin/env python3
"""Builds the card: src/card.js + src/map3d.js (the 3D map) + src/locales/*.json (one file per language) -> roborock-buddy-card.js.
HACS installs that one file. Change the files in src/, then run: python3 build.py"""
import json,glob,os
h=os.path.dirname(os.path.abspath(__file__)); L={os.path.basename(f)[:-5]:json.load(open(f,encoding='utf-8')) for f in sorted(glob.glob(h+'/src/locales/*.json'))}
keys=set().union(*(set(d['text']) for d in L.values())); pats=set().union(*(set(d['patterns']) for d in L.values())); errs=set().union(*(set(d['errors']) for d in L.values()))
for l,d in L.items():
    for n,a in (('text',keys),('patterns',pats),('errors',errs)):
        m=a-set(d[n]); 
        if m: print(f'{l}: {len(m)} missing in {n} (shown in English):',sorted(m)[:3])
s=open(h+'/src/card.js',encoding='utf-8').read(); m3='/*@MAP3D@*/'; assert s.count(m3)==1; s=s.replace(m3,open(h+'/src/map3d.js',encoding='utf-8').read().rstrip()); m='{/*@LOCALES@*/}'; assert s.count(m)==1
open(h+'/roborock-buddy-card.js','w',encoding='utf-8',newline='\n').write(s.replace(m,json.dumps(L,ensure_ascii=False,separators=(',',':'))))
print('built',os.path.getsize(h+'/roborock-buddy-card.js'),'bytes')
