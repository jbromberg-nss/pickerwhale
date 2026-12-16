#!/usr/bin/env bash
# Build a synthetic 12-class fixture from the synthetic roster sample.
#
# Each grade (5-8) is split into 3 sections; the three sections of every grade go to three
# different teachers, so each teacher has 4 classes -- one per grade -- with a completely
# different set of students in each. Teacher names are current F1 team principals.
#
# The split is DETERMINISTIC: students are ordered by the md5 of their row, so re-running
# this produces byte-identical output on any machine. No seeded RNG, no implementation drift.
#
# Input:  roster-sample.csv  (Last_Name,First_Name,Grade_Level,Student_Number)
# Output: classes-test.csv   (Teacher,Class_Name,Grade_Level,Last_Name,First_Name,Student_Number)
set -euo pipefail
cd "$(dirname "$0")"

IN=roster-sample.csv
OUT=classes-test.csv
TEACHERS=("Toto Wolff" "Fred Vasseur" "Andrea Stella")

[ -f "$IN" ] || { echo "missing $IN" >&2; exit 1; }

printf 'Teacher,Class_Name,Grade_Level,Last_Name,First_Name,Student_Number\n' > "$OUT"

for g in 5 6 7 8; do
  # rows for this grade, ordered by md5 of the row -> stable pseudo-random order
  # then round-robin into 3 sections so section sizes differ by at most 1
  awk -F, -v G="$g" 'NR>1 && $3==G' "$IN" \
  | while IFS= read -r row; do
      printf '%s  %s\n' "$(printf '%s' "$row" | md5sum | cut -c1-32)" "$row"
    done \
  | sort \
  | sed 's/^[0-9a-f]\{32\}  //' \
  | awk -F, -v g="$g" -v t0="${TEACHERS[0]}" -v t1="${TEACHERS[1]}" -v t2="${TEACHERS[2]}" '
      BEGIN { split("A B C", sec, " "); split(t0 "|" t1 "|" t2, tt, "|") }
      {
        i = (NR - 1) % 3
        printf "%s,Grade %s%s,%s,%s,%s,%s\n", tt[i+1], g, sec[i+1], g, $1, $2, $4
      }' >> "$OUT"
done

echo "wrote $OUT"
