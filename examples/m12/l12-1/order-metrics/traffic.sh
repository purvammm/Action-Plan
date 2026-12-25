#!/usr/bin/env bash
# 30 placed orders and 2 declined UPI payments, 6 at a time. Totals stay far from the 100 ms and 300 ms edges.
PORT="$1"
stores=(PNQ-BANER PNQ-BANER PNQ-KOTHRUD PNQ-BANER BLR-HSR PNQ-KOTHRUD PNQ-BANER HYD-GACHI BLR-HSR PNQ-BANER)
work=(30 45 60 120 210 330); pay=(10 15 20 30 40 120)        # totals 40, 60, 80, 150, 250, 450 ms
basket=(12000 35000 78000 145000)                             # ₹120, ₹350, ₹780, ₹1,450
for i in $(seq 0 29); do
  payment=UPI; [ $((i % 5)) -eq 4 ] && payment=CARD
  echo "store=${stores[i % 10]}&payment=$payment&basketPaise=${basket[i % 4]}&workMs=${work[i % 6]}&payMs=${pay[i % 6]}"
done > orders.txt
echo "store=PNQ-BANER&payment=UPI-DECLINED&basketPaise=35000&workMs=30&payMs=10" >> orders.txt
echo "store=BLR-HSR&payment=UPI-DECLINED&basketPaise=12000&workMs=30&payMs=10" >> orders.txt
xargs -P 6 -I{} curl -s -o /dev/null -X POST "localhost:$PORT/checkout?{}" < orders.txt
rm -f orders.txt
