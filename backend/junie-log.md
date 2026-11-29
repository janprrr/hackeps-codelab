# Registre de Junie

## Fase 13a — Materials docents

- Canvis: s'ha fet explícit el límit de 2 MiB i el rebuig de caràcters de control en l'extracció de text; `main.py` importa i registra el router de materials una sola vegada, sense activar el router d'esborranys de la fase 13b.
- Revisió humana: confirmar els formats i límits de càrrega, la restricció per propietari i l'eliminació de generacions/esborranys associats.
- Proves: `python -m unittest backend.tests.test_material_service backend.tests.test_material_router backend.tests.test_exercises_router` (17 proves) i `python -m unittest discover -s backend/tests` (70 proves), totes passades; `git diff --check` sense errors.
- Abast: aturat en acabar la fase 13a; no s'han fet canvis de frontend ni s'ha iniciat la implementació de la fase 13b.