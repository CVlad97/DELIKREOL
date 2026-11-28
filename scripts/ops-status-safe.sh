#!/usr/bin/env bash
set -u
ROOT=/opt/vlad/projects/DELIKREOL
OUT="$ROOT/reports/ops-status-latest.json"
mkdir -p "$ROOT/reports"
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
http=$(curl -L -s -o /dev/null -w '%{http_code}' --max-time 12 https://delikreol.com/ || echo 000)
cathttp=$(curl -L -s -o /dev/null -w '%{http_code}' --max-time 12 https://delikreol.com/catalogue || echo 000)
free=$(df -P / | awk 'NR==2{gsub(/%/,"",$5);print 100-$5}')
web=$(docker inspect -f '{{.State.Running}}' delikreol-web 2>/dev/null || echo unknown)
llm=$(curl -fsS --max-time 4 http://127.0.0.1:11434/api/tags 2>/dev/null | jq -r '[.models[].name]|join(",")' || echo unavailable)
last=$(cd "$ROOT" && git rev-parse --short HEAD 2>/dev/null || echo unknown)
jq -n --arg timestamp "$now" --arg home "$http" --arg catalog "$cathttp" --arg web "$web" --arg llm "$llm" --arg commit "$last" --argjson disk_free_percent "${free:-0}" '{timestamp:$timestamp,site_http:$home,catalog_http:$catalog,container_running:$web,ollama_models:$llm,git_commit:$commit,disk_free_percent:$disk_free_percent,checks:{site_ok:($home=="200"),catalog_ok:($catalog=="200"),container_ok:($web=="true"),disk_ok:($disk_free_percent>=15)},launch_status:"PILOT_ONLY_NO_GO",finance_status:"NO_LIVE_CHARGES_OR_RECONCILIATION_PROVEN",partner_messages_status:"6_EMAILS_SENT_WHATSAPP_UNVERIFIED",note:"Read-only operational snapshot. HTTP 200 does not prove checkout E2E."}' > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
cat "$OUT"
