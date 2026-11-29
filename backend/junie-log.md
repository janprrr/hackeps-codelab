# Registre de Junie

## Fase 13a — Materials docents

- Canvis: s'ha fet explícit el límit de 2 MiB i el rebuig de caràcters de control en l'extracció de text; `main.py` importa i registra el router de materials una sola vegada, sense activar el router d'esborranys de la fase 13b.
- Revisió humana: confirmar els formats i límits de càrrega, la restricció per propietari i l'eliminació de generacions/esborranys associats.
- Verificació actual: `python -m unittest backend.tests.test_material_service backend.tests.test_material_router` (15 proves) i `python -m unittest discover -s backend/tests` (85 proves), totes passades.
- Abast: aturat en acabar la fase 13a; no s'han fet canvis de frontend ni s'ha iniciat la implementació de la fase 13b.

## Interfície del professor — Materials docents

- Canvis: afegida la pujada amb validació prèvia, el llistat amb mida/caràcters/data, la visualització segura del text extret, l'esborrat i el ganxo de generació amb missatges per `404`, `409` i `503`.
- Fitxers: `frontend/teacher.html`, `frontend/js/teacher.js` i `frontend/css/style.css`; s'ha conservat `api.js` i les peticions de `FormData` deixen que el navegador generi el `Content-Type` amb boundary.
- Verificació: `git diff --check` correcte; la comprovació de sintaxi JS no s'ha pogut executar perquè `node` no està instal·lat.
- Revisió humana: provar la pujada, detall i esborrat autenticats al navegador; la generació encara depèn de l'endpoint de la fase 13b.
- Abast: cap canvi a les pàgines/script d'alumnes; aturat aquí per revisió humana.