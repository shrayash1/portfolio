# usage: batch.sh TAG SEEDS OPT [PIDS]  -> plays runs in 4 browsers at once, prints the table
T=$1; F=t-$T.json; rm -f $F; P=${4:-fire,kindlit,cinderpaw,blazemane,magmaw,water,puplash,rippig,tidehorn,grass,sprigcub,mossaur,bramblegore,pebblion,gloomhog,boulderback}
IFS=, read -ra A <<< "$P"; N=4; for i in 0 1 2 3; do L=""; for ((j=i;j<${#A[@]};j+=N)); do L="$L,${A[j]}"; done; [ -n "$L" ] && URL=${BASE:-http://localhost:5175/} PIDS=${L#,} SEEDS=$2 OPT="$3" TAG=$T OUT=$F node run.mjs $((9340+i)) sim out-b$i > out-$T-$i.log 2>&1 & sleep 4; done; wait
grep -h "errors:" out-$T-*.log | sort | uniq -c; grep -hi "error" out-$T-*.log | grep -v "errors: none" | sort | uniq -c | head -5; python -I -X utf8 table.py $F
