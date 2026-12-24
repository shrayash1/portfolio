import json,sys,collections,statistics as st
rows=[json.loads(l) for f in sys.argv[1:] for l in open(f)]; g=collections.defaultdict(list); [g[(r['arena'],r['pid'])].append(r) for r in rows]; m=lambda a:round(st.median(a),1)
for (a,p),R in sorted(g.items()): print(f"{a:8}{p:12} won {sum(r['end']=='win' for r in R)}/{len(R)} wave {m([r['wave'] for r in R]):4} t {m([r['t'] for r in R]):6} lv {m([r['lv'] for r in R]):5} lost/min {m([r['lpm'] for r in R]):6} coins {m([r['coins'] for r in R]):5}  ", ' '.join(f"{w[0]}s/L{w[1]}/{w[2]}%" for w in R[0]['waves']))
c=collections.Counter()
for r in rows:
    for k,v in r['src'].items(): c[k]+=v
print(c.most_common(6), 'deaths on wave', sorted(collections.Counter(r['wave'] for r in rows if r['end']=='dead').items()))
