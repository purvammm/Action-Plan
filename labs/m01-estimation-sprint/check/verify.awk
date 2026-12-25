# The checks behind verify.sh (verify.ps1 does the same in PowerShell and prints the same report).
# POSIX awk: runs with mawk (Ubuntu), gawk and the BSD awk of macOS. Called as
#   awk -v ranges=check/model-ranges.csv -v est=<dir>/estimates.csv -v headings=check/design-headings.txt \
#       -v design=<dir>/sangampaste-design.md -f check/verify.awk <the same four files in that order>
# 1. Estimates: a prompt counts when every number asked for it is within a factor of two of the model value
#    (low <= estimate <= high in check/model-ranges.csv); 8 of the 10 prompts must count and every row needs a number.
# 2. Design: every heading in check/design-headings.txt is a "## " heading of the design file with an answer of at
#    least 8 words under it (text inside <!-- --> comments does not count).

function trim(s) { sub(/^[ \t\r\n]+/, "", s); sub(/[ \t\r\n]+$/, "", s); return s }

# Splits one CSV line into f[1..n] with RFC 4180 quoting ("a,b" and "" inside quotes); returns n.
function csv(line, f,    n, i, c, q, cur, len) {
  split("", f)
  n = 0; cur = ""; q = 0; len = length(line)
  for (i = 1; i <= len; i++) {
    c = substr(line, i, 1)
    if (q) {
      if (c == "\"") { if (substr(line, i + 1, 1) == "\"") { cur = cur "\""; i++ } else q = 0 }
      else cur = cur c
    } else if (c == "\"") q = 1
    else if (c == ",") { f[++n] = cur; cur = "" }
    else cur = cur c
  }
  f[++n] = cur
  return n
}

# Column numbers by header name: col[name] = index; returns the number of columns.
function header(line, col,    f, n, i) {
  split("", col)
  n = csv(line, f)
  for (i = 1; i <= n; i++) col[tolower(trim(f[i]))] = i
  return n
}

# Byte units at the end of t: sets REST to t without the unit and returns the multiplier.
function bytesuffix(t) {
  REST = t
  if (t ~ /bytes?$/) { sub(/bytes?$/, "", REST); return 1 }
  if (t ~ /eb$/) { sub(/eb$/, "", REST); return 1e18 }
  if (t ~ /pb$/) { sub(/pb$/, "", REST); return 1e15 }
  if (t ~ /tb$/) { sub(/tb$/, "", REST); return 1e12 }
  if (t ~ /gb$/) { sub(/gb$/, "", REST); return 1e9 }
  if (t ~ /mb$/) { sub(/mb$/, "", REST); return 1e6 }
  if (t ~ /kb$/) { sub(/kb$/, "", REST); return 1e3 }
  if (t ~ /b$/) { sub(/b$/, "", REST); return 1 }
  return 1
}

# Reads an estimate in the row's family (qps, bytes, rate, gbmonth, count, inr) and returns it in the family's base
# unit (requests a second, bytes, bytes a second, GB a month, servers, rupees a month); -1 when it cannot.
function parse(raw, fam,    s, t, mult, p) {
  s = raw
  gsub(/[ \t_,]/, "", s)
  t = tolower(s)
  sub(/^(~|about|approximately|approx\.|approx)/, "", t)
  mult = 1
  if (fam == "qps") {
    sub(/(qps|rps|requests\/s|req\/s|requestsasecond|requestspersecond|asecond|persecond|\/sec|\/s)$/, "", t)
  } else if (fam == "count") {
    sub(/servers?$/, "", t)
  } else if (fam == "inr") {
    sub(/(amonth|permonth|\/month)$/, "", t)
    sub(/(rupees|inr|rs)$/, "", t)
    sub(/^(₹|rs\.|rs|inr)/, "", t)
  } else if (fam == "gbmonth") {
    sub(/(amonth|permonth|\/month)$/, "", t)
    if (t ~ /pb$/) { mult = 1e6; sub(/pb$/, "", t) }
    else if (t ~ /tb$/) { mult = 1e3; sub(/tb$/, "", t) }
    else if (t ~ /gb$/) { sub(/gb$/, "", t) }
    else if (t ~ /mb$/) { mult = 1e-3; sub(/mb$/, "", t) }
  } else if (fam == "bytes") {
    mult = bytesuffix(t); t = REST
  } else if (fam == "rate") {
    sub(/(persecond|asecond)$/, "", t)
    if (t ~ /bits?(\/s|ps)?$/ || s ~ /bps$/) {
      if (t ~ /bits?(\/s|ps)?$/) sub(/bits?(\/s|ps)?$/, "", t); else sub(/bps$/, "", t)
      p = 1
      if (t ~ /k$/) p = 1e3; else if (t ~ /m$/) p = 1e6; else if (t ~ /g$/) p = 1e9; else if (t ~ /t$/) p = 1e12
      if (p > 1) t = substr(t, 1, length(t) - 1)
      mult = p / 8
    } else {
      sub(/(\/s|ps)$/, "", t)
      mult = bytesuffix(t); t = REST
    }
  }
  if (t ~ /thousand$/) { mult = mult * 1e3; sub(/thousand$/, "", t) }
  else if (t ~ /k$/) { mult = mult * 1e3; sub(/k$/, "", t) }
  else if (t ~ /(lakhs|lakh|lacs|lac)$/) { mult = mult * 1e5; sub(/(lakhs|lakh|lacs|lac)$/, "", t) }
  else if (t ~ /(million|mn|m)$/) { mult = mult * 1e6; sub(/(million|mn|m)$/, "", t) }
  else if (t ~ /(crores|crore|cr)$/) { mult = mult * 1e7; sub(/(crores|crore|cr)$/, "", t) }
  else if (t ~ /(billion|bn)$/) { mult = mult * 1e9; sub(/(billion|bn)$/, "", t) }
  else if (t ~ /(trillion|tn)$/) { mult = mult * 1e12; sub(/(trillion|tn)$/, "", t) }
  if (t !~ /^\+?([0-9]+\.?[0-9]*|\.[0-9]+)(e[+-]?[0-9]+)?$/) return -1
  if (t + 0 <= 0) return -1
  return (t + 0) * mult
}

# Pads s to w characters, counting a UTF-8 character such as the rupee sign once (awk runs in the C locale).
function pad(s, w,    c, n) { c = s; n = gsub(/[\200-\277]/, "", c); return sprintf("%-" (w + n) "s", s) }

function fmtfactor(f) {
  if (f >= 100) return sprintf("%.0f", f)
  if (f >= 10) return sprintf("%.1f", f)
  return sprintf("%.2f", f)
}

function hint(fam) {
  if (fam == "qps") return "write requests a second, such as 12k"
  if (fam == "bytes") return "write a size, such as 12 TB"
  if (fam == "rate") return "write a rate, such as 1.5 GB/s or 12 Gbit/s"
  if (fam == "gbmonth") return "write GB a month, such as 3000"
  if (fam == "count") return "write a number of servers, such as 20"
  if (fam == "inr") return "write rupees a month, such as 3.7 lakh"
  return "write a number"
}

# Heading text for matching: lower case, single spaces, no closing #s.
function norm(s) { s = tolower(trim(s)); sub(/[ \t]+#+$/, "", s); gsub(/[ \t]+/, " ", s); return s }

# Words in a line of answer text: tokens with a letter or a digit.
function words(line,    w, n, i, c) {
  n = split(line, w, /[ \t]+/)
  c = 0
  for (i = 1; i <= n; i++) if (w[i] ~ /[A-Za-z0-9]/) c++
  return c
}

BEGIN { NEED = 8; MINWORDS = 8 }

FNR == 1 { if (substr($0, 1, 3) == "\357\273\277") $0 = substr($0, 4); infence = 0; incomment = 0; section = "" }
{ sub(/\r$/, "") }

FILENAME == ranges {
  if (FNR == 1) { header($0, rc); next }
  if (trim($0) == "") next
  csv($0, f)
  k = f[rc["prompt"]] SUBSEP f[rc["output"]]
  nrows++; order[nrows] = k
  rprompt[k] = f[rc["prompt"]]; rout[k] = f[rc["output"]]; rfam[k] = f[rc["family"]]
  rmodel[k] = f[rc["model"]] + 0; rlow[k] = f[rc["low"]] + 0; rhigh[k] = f[rc["high"]] + 0; rdisp[k] = f[rc["display"]]
  p = f[rc["prompt"]]
  if (!(p in ptitle)) { np++; porder[np] = p; ptitle[p] = f[rc["title"]] }
  next
}

FILENAME == est {
  if (FNR == 1) {
    est_seen = 1
    ncols = header($0, ec)
    if (!("prompt" in ec) || !("output" in ec) || !("estimate" in ec)) bad_est_header = 1
    next
  }
  if (bad_est_header || trim($0) == "") next
  n = csv($0, f)
  value = f[ec["estimate"]]
  # The estimate is the last column, so an unquoted 1,400 or 3,72,661 arrives as extra fields: join them again.
  if (ec["estimate"] == ncols) for (i = ncols + 1; i <= n; i++) value = value "," f[i]
  k = trim(f[ec["prompt"]]) SUBSEP trim(f[ec["output"]])
  if (k in rmodel) { given[k] = trim(value) }
  else { unknown++; if (unknown_first == "") unknown_first = trim(f[ec["prompt"]]) "," trim(f[ec["output"]]) }
  next
}

FILENAME == headings {
  if (trim($0) != "") { nh++; H[nh] = trim($0) }
  next
}

FILENAME == design {
  line = $0
  if (!incomment && line ~ /^[ \t]*(```|~~~)/) { infence = !infence; next }
  out = ""
  while (line != "") {
    if (incomment) {
      i = index(line, "-->")
      if (i == 0) { line = "" } else { line = substr(line, i + 3); incomment = 0 }
    } else {
      i = index(line, "<!--")
      if (i == 0) { out = out line; line = "" } else { out = out substr(line, 1, i - 1); line = substr(line, i + 4); incomment = 1 }
    }
  }
  if (!infence && out ~ /^##[ \t]/ && out !~ /^###/) { section = norm(substr(out, 3)); seen_h[section] = 1; next }
  if (!infence && out ~ /^#[ \t]/) { section = ""; next }
  if (section != "") wc[section] += words(out)
  next
}

END {
  if (bad_est_header || !est_seen) {
    print "FAIL: " est " has no prompt, output and estimate columns; download the worksheet again"
    exit 1
  }
  print "Estimation sprint: " est " against the model values in " ranges
  total = 0; filled = 0; unread = 0; counts = 0; unread_first = ""
  for (j = 1; j <= np; j++) {
    p = porder[j]
    print ptitle[p]
    inside = 0; outside = 0; empty = 0; bad = 0; n = 0
    for (r = 1; r <= nrows; r++) {
      k = order[r]
      if (rprompt[k] != p) continue
      n++; total++
      raw = (k in given) ? given[k] : ""
      if (raw == "") { empty++; continue }
      filled++
      v = parse(raw, rfam[k])
      if (v < 0) {
        bad++; unread++
        if (unread_first == "") unread_first = p " " rout[k]
        printf "  %-4s %-7s %-15s yours %s cannot read this: %s\n", "??", "-", rout[k], pad(raw, 14), hint(rfam[k])
        continue
      }
      ratio = v / rmodel[k]
      if (ratio >= 1) fac = "x" fmtfactor(ratio); else fac = "/" fmtfactor(1 / ratio)
      if (v >= rlow[k] && v <= rhigh[k]) { verdict = "ok"; inside++ }
      else if (v > rhigh[k]) { verdict = "high"; outside++ }
      else { verdict = "low"; outside++ }
      printf "  %-4s %-7s %-15s yours %s model %s\n", verdict, fac, rout[k], pad(raw, 14), rdisp[k]
    }
    if (inside == n) { counts++; printf "  counts: %d of %d within a factor of two\n", inside, n }
    else {
      detail = ""
      if (outside) detail = detail ", " outside " outside"
      if (bad) detail = detail ", " bad " unreadable"
      if (empty) detail = detail ", " empty " empty"
      printf "  does not count yet: %d of %d within a factor of two%s\n", inside, n, detail
    }
  }
  if (unknown) printf "Ignored %d row(s) that are not numbers of this lab (first: %s)\n", unknown, unknown_first
  printf "Prompts that count: %d of %d (%d needed)\n", counts, np, NEED

  print ""
  print "Design round: " design
  answered = 0; missing_first = ""; short_first = ""; nmissing = 0; nshort = 0
  for (j = 1; j <= nh; j++) {
    key = norm(H[j])
    if (!(key in seen_h)) {
      nmissing++; if (missing_first == "") missing_first = H[j]
      printf "  %-9s %s (heading not found: keep the headings as they are)\n", "missing", H[j]
      continue
    }
    c = (key in wc) ? wc[key] : 0
    if (c >= MINWORDS) { answered++; printf "  %-9s %s (%d words)\n", "ok", H[j], c }
    else { nshort++; if (short_first == "") short_first = H[j]; printf "  %-9s %s (%d words, %d needed)\n", "no answer", H[j], c, MINWORDS }
  }
  printf "Headings with an answer of %d words or more: %d of %d\n", MINWORDS, answered, nh
  print ""

  reason = ""
  if (filled == 0) reason = "no estimates yet (0 of " total " numbers filled in " est ")"
  else {
    if (counts < NEED) reason = counts " of " np " prompts count, " NEED " needed"
    if (unread) reason = join(reason, unread " estimate(s) cannot be read (first: " unread_first ")")
    if (filled < total) reason = join(reason, (total - filled) " of " total " numbers " (total - filled == 1 ? "is" : "are") " still empty")
  }
  if (nmissing == 1) reason = join(reason, "heading \"" missing_first "\" is missing from " design)
  else if (nmissing > 1) reason = join(reason, nmissing " headings are missing from " design " (first: \"" missing_first "\")")
  else if (answered == 0) reason = join(reason, "no design answers yet (0 of " nh " headings answered in " design ")")
  else if (nshort) reason = join(reason, nshort " of " nh " design headings " (nshort == 1 ? "has" : "have") " no answer yet (first: \"" short_first "\")")
  if (reason == "") { print "PASS"; exit 0 }
  print "FAIL: " reason
  exit 1
}

function join(a, b) { return a == "" ? b : a "; " b }
