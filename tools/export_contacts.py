#!/usr/bin/env python3
"""把聯絡名單匯出成 CSV，存到「下載項目」。名單是個資：不要放進 repo，也不要貼到公開的地方。

  python3 tools/export_contacts.py            匯出線上名單（要先用 Vgw@taic.info 登入 wrangler）
  python3 tools/export_contacts.py --local    匯出本機測試資料
"""
import csv, datetime, json, os, pathlib, subprocess, sys

where = '--local' if '--local' in sys.argv else '--remote'
worker = pathlib.Path(__file__).resolve().parent.parent / 'worker'
run = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'cgark-queue', where, '--json', '--command', 'SELECT * FROM contacts ORDER BY at'],
                     cwd=worker, capture_output=True, text=True)
if run.returncode: sys.exit(run.stderr or run.stdout)
rows = json.loads(run.stdout)[0]['results']
tz = datetime.timezone(datetime.timedelta(hours=8))
safe = lambda v: "'" + v if v[:1] in '=+-@' else v      # 避免 Excel 把內容當成公式執行
out = pathlib.Path.home() / 'Downloads' / f'cgark-contacts-{datetime.datetime.now(tz):%Y%m%d-%H%M%S}.csv'
with os.fdopen(os.open(out, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow(['時間', '姓名', 'Email', '學校', '科系', 'Discord 帳號', '暱稱', '興趣', '面試結果', '同意內容'])
    for r in rows:
        w.writerow([datetime.datetime.fromtimestamp(r['at'] / 1000, tz).strftime('%Y-%m-%d %H:%M')] + [safe(r[k]) for k in ('name', 'email', 'school', 'dept', 'discord', 'nick', 'skill', 'title', 'consent')])
print(f'{len(rows)} 筆 → {out}')
