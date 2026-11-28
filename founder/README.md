# Founder pour DELIKREOL

Installation du 22 octobre 2026.
Source : https://github.com/Jakeschincariol/founder-skill
Commit : fd9385b0cfe1b96bebce3898fbd506d73eff5a9d
Licence MIT conservée dans /opt/vlad/tools/founder-skill/LICENSE.
11 skills originaux dans ../.claude/skills ; suite d’origine : 29 tests réussis.

## Utilisation sur le VPS

```sh
cd /opt/vlad/projects/DELIKREOL
python3 scripts/founder-local.py status
python3 scripts/founder-local.py review --skill founder-ops
python3 scripts/founder-local.py plan
```

`review` produit trois questions de validation à partir du contexte et du module choisi. Utilise uniquement Ollama local, qwen2.5:1.5b, une requête bornée. Il ne reproduit pas le workflow complet de Claude ni le panel de 100 agents. Les sorties restent des brouillons à relire. Aucun code produit par le modèle n'est exécuté.

`plan` exécute le compilateur Python original. Verdict actuel : Incomplete, faute de données financières réelles. Aucune réponse de client n'a été fabriquée. Les outils originaux utilisent un affichage dollar : ne pas interpréter leur sortie comme des EUR sans adaptation explicite et vérifiée.

Les 11 modules sont aussi installés au format natif projet pour un futur hôte Claude Code. Aucune authentification Claude n'a été configurée.
Les analyses ne modifient ni commandes, ni paiements, ni comptes clients. Aucun démarrage permanent ni campagne externe n'est activé.

## Retrait

Retirer uniquement scripts/founder-local.py et les 11 dossiers founder-* ajoutés à .claude/skills. Conserver founder/ pour les résultats et /opt/vlad/tools/founder-skill pour la source.
