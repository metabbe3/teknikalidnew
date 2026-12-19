#!/usr/bin/env python3
"""sre_brief.py — fakta stabilitas harian kedua org utk SRE agent (read-only).

Worker error-counter kontekstual (ops-2026-09-24-01): baris npm-SIGKILL dari
self-heal healthcheck (by design, ops-2026-09-22-01) TIDAK lagi dilaporkan
sebagai error — dipasangkan dgn RestartCount/OOMKilled/Health dari docker inspect.

App error-counter kontekstual (ops-2026-10-04-01, mirror logika worker): 1-3 baris
auth one-off (InvalidCheck/pkce/CSRF) dlm ±60mnt container StartedAt pasca-deploy
= DEPLOY-NOISE, bukan REAL ERROR. Error di luar window/pattern TETAP dihitung.

Noise-free 3-kelas (ops-2026-11-23-01, gabung sre-2026-11-03-2 + sre-2026-11-21-1
+ sre-2026-11-21-2): (1) UPSTREAM_QUOTA 429/rate_limit/Usage-limit-reached dihitung
terpisah kapan pun; (2) ENOENT 'Failed to start server' <10mnt pasca-StartedAt =
DEPLOY_WINDOW; (3) AUTH_NOISE_RE dipakai LANGSUNG di hitungan errors (bukan cuma
window restart); (4) baris tanpa timestamp merge ke event ber-timestamp sebelumnya.
Kelas noise tidak lagi menaikkan real_errors. Gate dua arah via --selftest.
"""
import subprocess, datetime, re, os

WIB = datetime.timezone(datetime.timedelta(hours=7))
now = datetime.datetime.now(WIB).strftime("%Y-%m-%d %H:%M")

def sh(c, t=30, cap=700):
    try:
        r = subprocess.run(["bash", "-c", c], capture_output=True, text=True, timeout=t)
        return (r.stdout or r.stderr or "").strip()[:cap]
    except Exception as e:
        return "ERR " + str(e)

def classify_worker_errors(errors, sigkill_lines, restart_count, oom_killed, health, noise_parts=None):
    """Klasifikasi error counter worker (murni; noise-free ops-2026-11-23-01).

    Returns dict: {label, real_errors, note}
    - OOM dikalah-argumenkan dulu (real problem, bukan self-heal).
    - SIGKILL lines berpasangan RestartCount>=1 = SELF-HEAL (healthcheck pkill
      -> npm exit -> docker restart; by design ops-2026-09-22-01).
    - Kelas noise quota/deploy_window/auth (split_noise) tidak menaikkan real.
    - Sisa error tanpa pasangan restart = REAL ERROR.
    """
    if oom_killed:
        return {"label": "OOM-KILLED", "real_errors": errors,
                "note": "OOMKilled=true — cek memory limit, BUKAN self-heal"}
    if errors > 0 and sigkill_lines > 0 and restart_count >= 1:
        return {"label": "SELF-HEAL", "real_errors": 0,
                "note": f"npm-SIGKILL {sigkill_lines} baris berpasangan RestartCount={restart_count} "
                        "(healthcheck pkill by design ops-22-01) — bukan error betulan"}
    if noise_parts is not None:
        eff = noise_parts["real"] + noise_parts.get("truncated", 0)
        skipped = noise_parts["quota"] + noise_parts["deploy_window"] + noise_parts["auth"]
    else:
        eff, skipped = errors, 0
    if eff > 0:
        return {"label": "REAL ERROR", "real_errors": eff,
                "note": f"{eff} error betulan ({skipped} noise diskip) tanpa pasangan restart/SIGKILL — investigasi"}
    if errors > 0:
        return {"label": "NOISE-FILTERED", "real_errors": 0,
                "note": f"{errors} baris error semuanya kelas noise (quota={noise_parts['quota'] if noise_parts else 0} "
                        f"deploy_window={noise_parts['deploy_window'] if noise_parts else 0} "
                        f"auth={noise_parts['auth'] if noise_parts else 0}) — bukan error betulan"}
    return {"label": "CLEAN", "real_errors": 0, "note": "0 error 24h"}

def worker_error_context(container="teknikalidnew-worker-1"):
    """Hitung error + konteks docker inspect utk klasifikasi."""
    errors = sh(f"docker logs -t {container} --since 24h 2>&1 | grep -icE 'error|fatal|panic' || true")
    sigkill = sh(f"docker logs -t {container} --since 24h 2>&1 | grep -ic 'SIGKILL' || true")
    insp = sh(f"docker inspect {container} --format "
              "'{{.RestartCount}} {{.State.OOMKilled}} {{.State.Health.Status}}' 2>/dev/null")
    try:
        parts = insp.split()
        restart_count, oom_killed, health = int(parts[0]), parts[1] == "true", parts[2]
    except Exception:
        restart_count, oom_killed, health = -1, False, "unknown"
    try:
        errors_i = int(errors)
    except ValueError:
        errors_i = -1
    try:
        sigkill_i = int(sigkill)
    except ValueError:
        sigkill_i = 0
    started_dt = _parse_utc(sh(f"docker inspect {container} --format '{{{{.State.StartedAt}}}}' 2>/dev/null", cap=40))
    raw_lines = sh(f"docker logs -t {container} --since 24h 2>&1 | grep -iE 'error|fatal|panic' | head -200 || true", cap=30000).splitlines()
    parts = split_noise(raw_lines, started_dt)
    parts["truncated"] = max(errors_i - parts["total"], 0)
    return errors_i, sigkill_i, restart_count, oom_killed, health, parts

def classify_app_errors(errors, deploy_noise, container_age_h, health, noise_parts=None):
    """Klasifikasi error counter app (ops-2026-10-04-01 + noise-free ops-2026-11-23-01).

    noise_parts (hasil split_noise): kelas quota/deploy_window/auth dipakai LANGSUNG
    (fix sre-2026-11-21-1 — dulu auth-noise hanya diskip di window restart); tail
    terpotong (>200 baris) dihitung real (konservatif, 0-FN). Tanpa noise_parts =
    perilaku lama (deploy_noise window saja) utk kompatibilitas.
    """
    if noise_parts is not None:
        real = noise_parts["real"] + noise_parts.get("truncated", 0)
        skipped = noise_parts["quota"] + noise_parts["deploy_window"] + noise_parts["auth"]
    else:
        real = errors - deploy_noise
        skipped = deploy_noise
    if real > 0:
        return {"label": "REAL ERROR", "real_errors": real,
                "note": f"{real} error betulan ({skipped} noise diskip) — investigasi"}
    if errors > 0:
        if noise_parts is not None and noise_parts["deploy_window"] + noise_parts["auth"] >= errors:
            label = "DEPLOY-NOISE"
        elif noise_parts is not None:
            label = "NOISE-FILTERED"
        else:
            label = "DEPLOY-NOISE"
        return {"label": label, "real_errors": 0,
                "note": f"{errors} baris error semuanya kelas noise (quota={noise_parts['quota'] if noise_parts else 0} "
                        f"deploy_window={noise_parts['deploy_window'] if noise_parts else 0} "
                        f"auth={noise_parts['auth'] if noise_parts else deploy_noise}) — bukan error betulan"}
    return {"label": "CLEAN", "real_errors": 0, "note": "0 error 24h"}

# Regex timestamp ISO-8601 di log docker: 2026-10-05T00:31:03.123Z
TS_RE = re.compile(r"(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})")
AUTH_NOISE_RE = re.compile(r"InvalidCheck|pkce|CSRF|UnknownAction|MissingCSRF|authjs", re.IGNORECASE)
# ops-2026-11-23-01: kelas noise tambahan (LLM-kuota z.ai + race file .next pasca-restart)
QUOTA_NOISE_RE = re.compile(r"\b429\b|rate_limit|rate limit|Usage limit reached", re.IGNORECASE)
DEPLOY_ENOENT_RE = re.compile(r"ENOENT|Failed to start server", re.IGNORECASE)


def _parse_utc(text):
    """Parse StartedAt docker / ts ISO -> datetime UTC aware; None kalau gagal (murni)."""
    for fmt in ("%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%dT%H:%M:%fZ"):
        try:
            return datetime.datetime.strptime(text, fmt).replace(tzinfo=datetime.timezone.utc)
        except ValueError:
            continue
    m = TS_RE.match(text or "")
    if m:
        y, mo, d, h, mi, sec = map(int, m.groups())
        try:
            return datetime.datetime(y, mo, d, h, mi, sec, tzinfo=datetime.timezone.utc)
        except ValueError:
            return None
    return None

def split_noise(lines, started_dt=None, enoent_window_s=600):
    """Klasifikasi baris error mentah -> kelas noise vs real (ops-2026-11-23-01, murni).

    Kelas noise (TIDAK menaikkan real_errors):
    - quota: 429 / rate_limit / Usage limit reached (kuota upstream z.ai/LLM) kapan pun.
    - deploy_window: ENOENT / 'Failed to start server' dgn timestamp dlm
      [StartedAt-60s, StartedAt+enoent_window_s] (race file .next pasca-restart).
      Baris ENOENT tanpa timestamp TIDAK diskip — tak bisa dibuktikan dlm window (0-FN).
    - auth: AUTH_NOISE_RE kapan pun (bot-probe UnknownAction dll; fix sre-2026-11-21-1:
      dulu hanya dihitung noise bila jatuh di window restart).
    Returns dict(total, quota, deploy_window, auth, real, real_lines).
    """
    total = quota = dw = auth = 0
    real_lines = []
    for line in lines:
        line = (line or "").strip()
        if not line:
            continue
        total += 1
        if QUOTA_NOISE_RE.search(line):
            quota += 1
            continue
        ts = None
        m = TS_RE.search(line)
        if m:
            y, mo, d, h, mi, sec = map(int, m.groups())
            try:
                ts = datetime.datetime(y, mo, d, h, mi, sec, tzinfo=datetime.timezone.utc)
            except ValueError:
                ts = None
        if DEPLOY_ENOENT_RE.search(line) and started_dt is not None and ts is not None \
                and started_dt - datetime.timedelta(seconds=60) <= ts \
                <= started_dt + datetime.timedelta(seconds=enoent_window_s):
            dw += 1
            continue
        if AUTH_NOISE_RE.search(line):
            auth += 1
            continue
        real_lines.append(line)
    return {"total": total, "quota": quota, "deploy_window": dw, "auth": auth,
            "real": len(real_lines), "real_lines": real_lines}

def collapse_error_clusters(lines, window_s=60):
    """Collapse baris error ber-digest sama dalam jendela waktu (ops-2026-10-29-03).

    N baris error dengan digest identik (lowercase, tanpa angka/hex/ts) yang
    berdekatan dalam window_s detik = 1 event, annotasi cluster xN. Tujuan:
    brief SRE tanpa false-positive storm (10x MissingCSRF dlm 1,2 dtk = 1 event,
    bukan 10). Baris tanpa timestamp = dihitung 1 event per baris (konservatif).
    Murni unit-testable.
    """
    import datetime as _dt
    def _digest(line):
        # buang angka/hex/id panjang + lowercase -> signature pesan
        return re.sub(r"[0-9a-f]{4,}|\d+", "", line).strip().lower()

    def _ts(line):
        m = TS_RE.search(line)
        if not m:
            return None
        y, mo, d, h, mi, sec = map(int, m.groups())
        try:
            return _dt.datetime(y, mo, d, h, mi, sec, tzinfo=_dt.timezone.utc)
        except ValueError:
            return None

    events = []  # list of (digest, ts_or_None, count)
    last_ts_idx = None  # ops-2026-11-23-01: baris tanpa ts = sambungan multi-line
    for line in lines:
        line = (line or "").strip()
        if not line:
            continue
        g, t = _digest(line), _ts(line)
        if t is None:
            # sambungan multi-line (stack-trace/format authjs): merge ke event
            # ber-timestamp sebelumnya (sre-2026-11-21-2), bukan cluster baru.
            if last_ts_idx is not None:
                events[last_ts_idx][2] += 1
            else:
                events.append([g, None, 1])  # tak ada predecessor -> konservatif
            continue
        merged = False
        for i in range(len(events) - 1, -1, -1):
            ev = events[i]
            if ev[1] is None:
                continue
            gap = abs((t - ev[1]).total_seconds())
            if gap <= window_s and ev[0] == g:
                ev[1] = t  # window bergulir
                ev[2] += 1
                last_ts_idx = i
                merged = True
                break
            if gap > window_s:
                break  # events terurut; stop scan mundur
        if not merged:
            events.append([g, t, 1])
            last_ts_idx = len(events) - 1
    return events

def app_error_context(container="teknikalidnew-app-1"):
    """Hitung error + noise-in-window app utk klasifikasi (read-only)."""
    errors = sh(f"docker logs -t {container} --since 24h 2>&1 | grep -icE 'error|fatal|panic' || true")
    started = sh(f"docker inspect {container} --format '{{{{.State.StartedAt}}}}' 2>/dev/null", cap=40)
    insp = sh(f"docker inspect {container} --format "
              f"'{{{{.RestartCount}}}} {{{{.State.OOMKilled}}}} {{{{.State.Health.Status}}}}' 2>/dev/null", cap=60)
    try:
        parts = insp.split()
        health = parts[2]
    except Exception:
        health = "unknown"
    try:
        errors_i = int(errors)
    except ValueError:
        errors_i = -1
    started_dt = _parse_utc(started)
    container_age_h = None
    if started_dt:
        container_age_h = round((datetime.datetime.now(datetime.timezone.utc) - started_dt).total_seconds() / 3600, 2)
    # window ±60mnt (ops-2026-10-04-01) tetap dihitung utk label DEPLOY-NOISE
    noise = 0
    if started_dt and container_age_h is not None and container_age_h <= 60.0:
        raw20 = sh(f"docker logs -t {container} --since 24h 2>&1 | grep -iE 'error|fatal|panic' | head -20 || true", cap=4000)
        for line in raw20.splitlines():
            m = TS_RE.search(line)
            if not (m and AUTH_NOISE_RE.search(line)):
                continue
            ts = _parse_utc(m.group(0) + "Z")
            if ts and started_dt - datetime.timedelta(minutes=60) <= ts <= started_dt + datetime.timedelta(minutes=60):
                noise += 1
    # ops-2026-11-23-01: klasifikasi 3-kelas noise dari sampel baris (bounded 200)
    raw_lines = sh(f"docker logs -t {container} --since 24h 2>&1 | grep -iE 'error|fatal|panic' | head -200 || true", cap=30000).splitlines()
    parts = split_noise(raw_lines, started_dt)
    parts["truncated"] = max(errors_i - parts["total"], 0)  # tail >200 baris dihitung real
    return errors_i, noise, container_age_h, health, parts

def backup_freshness(pattern_dir, max_age_h, min_size_bytes, label, glob_pat="*.sql.gz"):
    """Cek backup .sql.gz terbaru di dir (ops-2026-10-08-01, murni unit-testable).

    Returns dict: {file, age_h, size_mb, verdict, note}.
    - Tidak ada file/dir hilang      -> verdict STALE (note jelas).
    - mtime > max_age_h              -> verdict STALE (mati senyap).
    - size < min_size_bytes          -> verdict SUSPICIOUS (file muncul tapi kosong).
    - Sehat                          -> verdict OK.
    Alert-only: pemanggil mencetak note, exit code TIDAK diubah.
    """
    import glob, os
    files = sorted(glob.glob(os.path.join(pattern_dir, glob_pat)))
    if not files:
        return {"file": f"{pattern_dir}/{glob_pat} (TIDAK ADA)", "age_h": None,
                "size_mb": None, "verdict": "STALE",
                "note": f"{label}: TIDAK ADA file backup {glob_pat} di {pattern_dir} — backup mati?"}
    # termuda by mtime (bukan sort nama — 'manual_premigration' menang alphabetis)
    latest = max(files, key=os.path.getmtime)
    st = os.stat(latest)
    age_h = round(max((datetime.datetime.now() - datetime.datetime.fromtimestamp(st.st_mtime)).total_seconds(), 0) / 3600, 1)
    size_mb = round(st.st_size / 1e6, 1)
    if age_h > max_age_h:
        return {"file": latest, "age_h": age_h, "size_mb": size_mb,
                "verdict": "STALE",
                "note": f"{label}: backup TERAKHIR {age_h}h lalu (> {max_age_h}h) — {os.path.basename(latest)} — cek cron backup!"}
    if st.st_size < min_size_bytes:
        return {"file": latest, "age_h": age_h, "size_mb": size_mb,
                "verdict": "SUSPICIOUS",
                "note": f"{label}: backup terbaru cuma {size_mb}MB (< {min_size_bytes//1000}KB) — cek integritas dump!"}
    return {"file": latest, "age_h": age_h, "size_mb": size_mb,
            "verdict": "OK", "note": f"{label}: fresh {age_h}h lalu, {size_mb}MB"}


def _selftest():
    """Gate dua arah ops-2026-11-23-01 (replay fixture 21 Nov & 3 Nov, tanpa docker)."""
    import datetime as _dt
    U = _dt.timezone.utc
    fix_21nov = [
        "2026-11-21T00:49:38.100Z info [auth][error] UnknownAction on /api/auth/login",
        "2026-11-21T00:49:41.200Z info [auth][error] UnknownAction on /api/auth/login",
        "2026-11-21T00:49:55.300Z info [auth][error] UnknownAction on /api/auth/me",
        "2026-11-21T05:12:01.000Z error Error: Usage limit reached (z.ai provider) HTTP 429",
        "2026-11-21T05:12:04.000Z error Error: Usage limit reached (z.ai provider) HTTP 429",
        "2026-11-21T05:12:07.000Z error Error: Usage limit reached (z.ai provider) HTTP 429",
    ]
    fix_3nov = [f"2026-11-03T01:02:{i:02d}.000Z error Error: ENOENT: no such file or directory, stat '/app/.next/server' (Failed to start server)" for i in range(7)] + [
        "2026-11-03T06:00:01.000Z error fetch failed: upstream 429 rate_limit (z.ai)",
        "2026-11-03T06:00:02.000Z error fetch failed: upstream 429 rate_limit (z.ai)",
        "2026-11-03T06:00:03.000Z error fetch failed: upstream 429 rate_limit (z.ai)",
    ]
    real_err = "2026-11-21T02:00:00.000Z error TypeError: Cannot read properties of undefined (reading 'map') at StockTable"
    ok = True
    def chk(name, cond):
        nonlocal ok
        print(("PASS" if cond else "FAIL"), name)
        ok = ok and cond
    # (a) replay 21 Nov: bukan REAL, real_errors=0
    p21 = split_noise(fix_21nov)
    v21 = classify_app_errors(len(fix_21nov), 0, 30.0, "healthy", p21)
    chk("(a) 21Nov split real=0 auth=3 quota=3", p21["real"] == 0 and p21["auth"] == 3 and p21["quota"] == 3)
    chk("(a) 21Nov verdict bukan REAL, real_errors=0", v21["label"] != "REAL ERROR" and v21["real_errors"] == 0)
    # (b) replay 3 Nov: ENOENT dlm window + 429 -> bukan REAL
    p3 = split_noise(fix_3nov, started_dt=_dt.datetime(2026, 11, 3, 1, 0, 0, tzinfo=U))
    v3 = classify_worker_errors(len(fix_3nov), 0, 1, False, "healthy", p3)
    chk("(b) 3Nov deploy_window=7 quota=3 real=0", p3["deploy_window"] == 7 and p3["quota"] == 3 and p3["real"] == 0)
    chk("(b) 3Nov verdict bukan REAL, real_errors=0", v3["label"] != "REAL ERROR" and v3["real_errors"] == 0)
    # ENOENT di LUAR window tetap real (gate dua arah, arah kedua)
    p3_out = split_noise(fix_3nov, started_dt=_dt.datetime(2026, 11, 3, 12, 0, 0, tzinfo=U))
    chk("(b2) ENOENT di luar window tetap dihitung (real>=7)", p3_out["real"] >= 7)
    # (c) injeksi error ASLI tetap REAL meski noise ada
    pr = split_noise(fix_21nov + [real_err])
    vr = classify_app_errors(len(fix_21nov) + 1, 0, 30.0, "healthy", pr)
    chk("(c) injeksi asli -> REAL ERROR real_errors=1", vr["label"] == "REAL ERROR" and vr["real_errors"] == 1)
    # (d) no-ts merge ke cluster sebelumnya (sre-2026-11-21-2)
    cl = collapse_error_clusters([
        "2026-11-21T00:49:38.100Z info [auth][error] UnknownAction on /api/auth/login",
        "    at parseOAuthUserInfo (/app/node_modules/next-auth/core/index.js:12:3)",
        "2026-11-21T00:49:52.000Z info [auth][error] UnknownAction on /api/auth/login",
    ])
    chk("(d) no-ts merge -> 1 cluster x3", len(cl) == 1 and cl[0][2] == 3)
    # (e) kompatibilitas: klasifikasi tanpa noise_parts tetap jalan
    ve = classify_app_errors(2, 0, 30.0, "healthy")
    chk("(e) legacy path tanpa noise_parts", ve["label"] == "REAL ERROR" and ve["real_errors"] == 2)
    print("SELFTEST:", "PASS" if ok else "FAIL")
    return 0 if ok else 1

if "--selftest" in __import__("sys").argv[1:]:
    __import__("sys").exit(_selftest())

print(f"=== SRE BRIEF {now} (fakta, read-only) ===")
print("\n[DOCKER HEALTH]")
print(sh("docker ps --format '{{.Names}}\t{{.Status}}'"))
print("\n[DISK]")
print(sh("df -h / | tail -1"))
print("\n[DOCKER RECLAIMABLE]  # visibility sre-2026-09-23-1 / -24-02 — trend headroom server")
print(sh("docker system df --format '{{.Type}}: total={{.Size}} reclaimable={{.Reclaimable}}' | grep -E 'Images|Build Cache'"))
print("\n[UPTIME]")
print(sh("uptime"))
print("\n[SITE LATENCY]")
for site in ["https://teknikal.id", "https://hivepos.id"]:
    print(site, sh(f"curl -s -o /dev/null -w '%{{http_code}} %{{time_total}}s' -A Mozilla {site}"))
print("\n[RESTART LOOPS?]")
print(sh("docker ps -a --format '{{.Names}} {{.Status}}' | grep -iE 'restarted|unhealthy' | head -5 || true"))
print("\n[STACK RESTART DRIFT]  # hivepos-2026-10-27-03: daemon-level restart serentak (Docker Desktop update) harus terlihat di brief pagi")
# StartedAt semua container hivepos-* seharusnya beragam (deploy terpisah). Satu timestamp
# seragam = daemon restart (preseden 27-28 Okt: Docker Desktop update 2 gelombang, 9 mnt downtime).
_starts = sh("docker ps --filter name=hivepos- --format '{{.Names}} {{.RunningFor}}'", t=15, cap=500)
print(_starts)
EOF_MARKER = False
print("\n[WA GATEWAY SESSIONS]  # prd-hivepos-2026-10-27-01 — 'healthy' container dengan 0 session = false-green; alert-only, exit tetap 0")
# docker exec node fetch: paling andal — tidak bergantung port publish, lokal-only.
wa_health = sh('docker exec hivepos-whatsapp-gateway-1 node -e '
               '\'fetch("http://127.0.0.1:3001/health").then(r=>r.text()).then(t=>process.stdout.write(t)).catch(()=>process.exit(1))\' 2>/dev/null',
               t=15, cap=300)
try:
    import json as _json
    wa = _json.loads(wa_health)
    wa_n = wa.get("activeSessions", wa.get("sessions"))
    print(f"WA gateway sessions: {wa_n} (status={wa.get('status')})")
    if wa_n == 0:
        print("ALERT: WA gateway 0 session — kanal notifikasi WA mati (owner belum scan QR); notifikasi WA/day-1 push tidak terkirim — POST /:tenantId/connect + scan QR")
except Exception:
    print(f"WA gateway sessions: UNKNOWN — gateway down/tidak terjangkau ({wa_health[:100]})")
print("\n[APP ERRORS 24h teknikal — kontekstual (ops-2026-10-04-01)]")
a_errors, a_noise, a_age_h, a_health, a_parts = app_error_context()
a_verdict = classify_app_errors(a_errors, a_noise, a_age_h, a_health, a_parts)
print(f"raw_grep={a_errors} [triple ops-23-01] quota={a_parts['quota']} deploy_window={a_parts['deploy_window']} "
      f"auth_noise={a_parts['auth']} window_noise={a_noise} truncated={a_parts['truncated']} container_age={a_age_h}h Health={a_health}")
print(f"VERDICT: {a_verdict['label']} | real_errors={a_verdict['real_errors']} | {a_verdict['note']}")
# ops-2026-10-29-03: tampilkan juga cluster-collapsed view (N baris ber-digest
# sama dlm 60s = 1 event) supaya storm 10x dlm 1,2 dtk tak dibaca 10 insiden.
try:
    _raw20 = sh("docker logs -t teknikalidnew-app-1 --since 24h 2>&1 | grep -iE 'error|fatal|panic' | head -20 || true", cap=4000)
    _events = collapse_error_clusters(_raw20.splitlines())
    if _events:
        print("error clusters (60s):")
        for _g, _t, _n in _events:
            _tag = f" cluster x{_n}" if _n > 1 else ""
            print(f"  - {_g[:110]}{_tag}")
    else:
        print("error clusters: 0")
except Exception as _e:
    print(f"error clusters: SKIP ({_e})")
print("\n[WORKER ERRORS 24h — kontekstual]")
w_errors, w_sigkill, w_restart, w_oom, w_health, w_parts = worker_error_context()
w_verdict = classify_worker_errors(w_errors, w_sigkill, w_restart, w_oom, w_health, w_parts)
print(f"raw_grep={w_errors} [triple ops-23-01] quota={w_parts['quota']} deploy_window={w_parts['deploy_window']} "
      f"auth_noise={w_parts['auth']} truncated={w_parts['truncated']} sigkill_lines={w_sigkill} RestartCount={w_restart} OOMKilled={w_oom} Health={w_health}")
print(f"VERDICT: {w_verdict['label']} | real_errors={w_verdict['real_errors']} | {w_verdict['note']}")
print("\n[HERMES RUN LEDGER HARI INI]")
print(sh("python3 ~/.hermes/scripts/run_ledger.py --status 2>/dev/null | tail -8 || true"))

print("\n[BACKUP FRESHNESS]  # ops-2026-10-08-01 — 'Up 3 weeks' != backup sukses; alert-only, exit tetap 0")
# Premis awal spec (host copy 2x/hari) KELIRU — hasil verifikasi 8 Okt:
#   - host copy ~/backups/hivepos = HARIAN 01:25 (paritas teknikal, owner 4 Okt)
#   - yang 2x/hari = sidecar container -> ~/Documents/hivepos/backups (pos_saas_*.sql.gz)
# Keduanya dimonitor sesuai kenyataan masing-masing (CTO koreksi spec ke repo).
for cfg in [
    ("~/backups/teknikalid", 26, 100_000, "teknikal host (harian 01:1x, <=26h, >100KB)", "*.sql.gz"),
    ("~/backups/hivepos", 26, 500_000, "hivePOS host (harian 01:25, <=26h, >500KB)", "*.sql.gz"),
    ("~/Documents/hivepos/backups", 14, 500_000, "hivePOS sidecar (2x/hari, <=14h, >500KB)", "pos_saas_*.sql.gz"),
]:
    d = os.path.expanduser(cfg[0])
    r = backup_freshness(d, cfg[1], cfg[2], cfg[3], cfg[4])
    flag = "" if r["verdict"] == "OK" else "  <<< ALERT"
    print(f"{r['note']} [{r['verdict']}]{flag}")

# ops-2026-11-06-01 (7 Nov): OFFSITE alert — marker offsite-last-success ditulis
# offsite_backup_sync.sh hanya saat sync sukses; hilang/stale >24h = offsite mati
# (insiden nyata: token rclone gdrive expired 3 Nov, job disabled, marker tak ada
# lagi). Fail-open DILARANG: file tak ada = ALERT, bukan diam.
print()
_marker = os.path.expanduser("~/backups/offsite-last-success")
if os.path.exists(_marker):
    import datetime as _dt
    _age_h = ( _dt.datetime.now() - _dt.datetime.fromtimestamp(os.path.getmtime(_marker)) ).total_seconds() / 3600
    if _age_h > 24:
        print(f"offsite gdrive: sync terakhir {_age_h:.0f}h lalu (>24h)  <<< ALERT")
    else:
        print(f"offsite gdrive: sync terakhir {_age_h:.0f}h lalu [OK]")
else:
    print("offsite gdrive: marker ~/backups/offsite-last-success TIDAK ADA — offsite backup MATI (rclone token expired? job disabled?)  <<< ALERT")
print("\n=== SELESAI — SRE agent: analisis SLO dari fakta (latency/error/restart), usulan → product-backlog.json idea, BUKAN deploy ===")
