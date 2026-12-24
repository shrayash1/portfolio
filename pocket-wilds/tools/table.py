import json,sys,collections,statistics as st
T={'fire':'fire','kindlit':'fire','cinderpaw':'fire','blazemane':'fire','magmaw':'fire','water':'water','puplash':'water','rippig':'water','tidehorn':'water','grass':'grass','sprigcub':'grass','mossaur':'grass','bramblegore':'grass','pebblion':'ground','gloomhog':'ground','boulderback':'ground'}
N={'fire':'Embkit','water':'Ripplet','grass':'Sproutle'}
rows=[json.loads(l) for f in sys.argv[1:] for l in open(f)]
g=collections.defaultdict(list); [g[(r['tag'],r['pid'])].append(r) for r in rows]; med=lambda a:round(st.median(a),1)
if 'boss' in rows[0]:
    print('pet type level | won | secs | HP lost % | held %')
    d=collections.defaultdict(list); [d[(r['tag'],r['level'],r['pid'])].append(r) for r in rows]
    for (t,l,p),a in sorted(d.items(),key=lambda x:(x[0][0],x[0][1],list(T).index(x[0][2]))): print(f"{t:7} L{l:<3}{N.get(p,p):12}{T[p]:7} won {sum(r['end']=='win' for r in a):2}/{len(a)}  {med([r['secs'] for r in a]):6} s  lost {med([r['lost'] for r in a]):5}%  held {med([r['held'] for r in a])}%  ",' '.join(f"{b[:4]}:{med([r['secs'] for r in a if r['boss']==b])}" for b in ('bramblegore','boulderback','tidehorn','magmaw')))
else:
    for tag in sorted({k[0] for k in g}):
        print(tag,' pet type | full 10 min | median t | kills | level | dps | ult% | HP lost/min | frozen% held%')
        for p in T:
            a=g.get((tag,p)); 
            if a: print(f"  {N.get(p,p):12}{T[p]:7}{sum(r['end']!='dead' for r in a):3}/{len(a):<3}{med([r['t'] for r in a]):6} {med([r['kills'] for r in a]):7} {med([r['lv'] for r in a]):5} {med([r['dps'] for r in a]):7} {med([r['ult'] for r in a]):5}% {med([r['lpm'] for r in a]):6} {med([r['froz'] for r in a]):6} {med([r['held'] for r in a]):5}")
        for ty in ('fire','water','grass','ground'):
            a=[r for p in T if T[p]==ty for r in g.get((tag,p),[])]
            if a: print(f"  = {ty:8} survived {round(100*sum(r['end']!='dead' for r in a)/len(a))}%  t {med([r['t'] for r in a])}  kills {med([r['kills'] for r in a])}  dps {med([r['dps'] for r in a])}  lost/min {med([r['lpm'] for r in a])}")
