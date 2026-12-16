#!/usr/bin/env bash
# Open, unblocked, unclaimed tickets — the takeable edge of the map.
cd "$(dirname "$0")" || exit 1
closed=" $(grep -l '^state: closed' tickets/*.md 2>/dev/null | sed 's|tickets/||;s|-.*||' | tr '\n' ' ')"
for f in tickets/*.md; do
  grep -q '^state: open' "$f" || continue
  grep -qE '^assignee: *[^ ]' "$f" && continue
  deps=$(sed -n 's/^blocked_by: *\[\(.*\)\]/\1/p' "$f" | tr -d ' ' | tr ',' '\n')
  ready=1
  for d in $deps; do [ -n "$d" ] && [[ "$closed" != *" $d "* ]] && ready=0
  done
  [ "$ready" = 1 ] && printf '%-34s %s\n' "$(basename "$f")" "$(sed -n 's/^# //p' "$f" | head -1)"
done
