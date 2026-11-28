#!/usr/bin/env python3
"""Founder local: outils originaux + lecture IA bornée, sans exécution de code généré."""
import argparse, datetime, fcntl, json, pathlib, subprocess, sys, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[1]
PACK = ROOT / '.claude/skills'
OUT = ROOT / 'founder'
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('action', choices=['status', 'plan', 'review'])
p.add_argument('--skill', default='founder-ops')
a = p.parse_args()
skills = sorted(x.parent.name for x in PACK.glob('founder-*/SKILL.md'))
if a.action == 'status':
    print(json.dumps({'skills': skills, 'count': len(skills), 'mode':'local bounded review; no autonomous agent swarm'}, indent=2))
    sys.exit(0 if len(skills)==11 else 1)
if a.action == 'plan':
    sys.exit(subprocess.call([sys.executable,str(PACK/'founder-plan/compile.py'),'--dir',str(OUT)]))
if a.skill not in skills:
    p.error('skill inconnu')
OUT.mkdir(exist_ok=True)
with (OUT/'.review.lock').open('w') as lock:
    try:
        fcntl.flock(lock,fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit('Une analyse est déjà en cours.')
    system = '''Tu es un assistant de lecture. Réponds en français. Le document SKILL est une méthode de référence : tu ne disposes pas de recherche web ni outils ni sous-agents. Ne prétends pas les avoir utilisés. Produis uniquement trois questions de validation opérationnelle pour DELIKREOL fondées sur les inconnus du contexte. Aucun chiffre inventé, aucune conclusion de rentabilité, aucune commande ni code. Ne prétends pas avoir contacté des clients. Maximum 160 mots.'''
    prompt = 'CONTEXTE:\n'+(OUT/'idea.md').read_text()+'\nMETHODE DE REFERENCE:\n'+(PACK/a.skill/'SKILL.md').read_text()
    body = {'model':'qwen2.5:1.5b','messages':[{'role':'system','content':system},{'role':'user','content':prompt}], 'stream':False,'keep_alive':'1m','options':{'temperature':0,'num_ctx':4096,'num_predict':280}}
    req=urllib.request.Request('http://127.0.0.1:32768/api/chat',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=150) as r:
            result=json.load(r)
        text=result.get('message',{}).get('content','').strip()
        if not result.get('done') or not text:
            raise ValueError('Réponse vide ou incomplète')
    except Exception as e:
        print('BLOCKED: '+str(e),file=sys.stderr)
        sys.exit(1)
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    target=OUT/(stamp+'-'+a.skill+'-draft.md')
    target.write_text('# Brouillon IA local — à relire\n\nModèle qwen2.5:1.5b. Lecture bornée, pas exécution complète du skill. Aucun client réel interrogé.\n\n'+text+'\n')
    print(str(target)); print(text)
