# arena.sh TAG SEEDS EXTRA PIDS -> all five arenas for these pets
T=$1; F=t-$T.json; rm -f $F; i=0; for a in ${ARENAS:-verdant ember frost stone chaos}; do URL=${BASE:-http://localhost:5175/} PIDS=$4 SEEDS=$2 OPT="{arena:'$a'$3}" TAG=$T OUT=$F node run.mjs $((9350+i)) sim out-b$i > out-$T-$i.log 2>&1 & i=$((i+1)); sleep 3; done; wait
grep -h "rror" out-$T-*.log | grep -v "errors: none" | sort | uniq -c | cut -c1-400 | head -6; python -I -X utf8 table-arena.py $F
