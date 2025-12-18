# Agent-Regeln für n8n-Workflows (wichtig!)

Dieses Repo nutzt einen **Workflow-Editor-Export**, um große n8n-Workflow-JSONs (`workflows/*.json`) nicht direkt bearbeiten zu müssen (Cursor-Crashes, schlechte Lesbarkeit).

## Grundprinzip (immer!)

- **Wenn eine Änderung in `workflow_editor/` abbildbar ist, MUSS sie dort gemacht werden.**
- **`workflows/*.json` darf nur für Änderungen genutzt werden, die NICHT in `workflow_editor/` extrahiert werden.**
- Der Agent darf **niemals** „zur Sicherheit“ direkt in `workflows/*.json` Prompt-/Code-/JSON-Strings ändern, die aus dem Editor kommen.
- Der Agent darf **niemals automatisch** nach Änderungen an `workflows/*.json` einen Export (`wf-export`) durchführen (sonst entstehen ungewollte Überschreibungen/Drift).

## Welche Inhalte gehören in `workflow_editor/`?

Typischerweise sind das (nicht abschließend):

- **Code**: `jsCode`, `functionCode`, `pythonCode`
- **Prompts**: LangChain `text`/`prompt`/`systemMessage`/`instructions`/`template`
- **JSON-Inhalt**: `inputSchema`, `jsonBody` und andere „json/schema“-Strings
- **Sticky Notes**: `content`

Wenn du unsicher bist: **immer zuerst `wf-export` ausführen** und schauen, ob das Feld als Datei im Editor existiert.

## Arbeitsablauf für Änderungen am Workflow

### 1) Export (falls noch nicht vorhanden oder veraltet)

- Interaktiv:

```bash
make wf-export
```

- Oder explizit:

```bash
make wf-export WORKFLOW=workflows/<datei>.json
```

### 2) Änderungen durchführen

- **Alle Änderungen an Prompt/Code/JSON** in den Dateien unter:
  - `workflow_editor/<workflow>/nodes/<nodeName__nodeId>/*`
- Keine Änderungen an `manifest.json` (Zuordnung ist automatisch).

### 3) Import / Merge zurück in `workflows/*.json`

```bash
make wf-import WORKFLOW=workflows/<datei>.json
```

Optionaler Dry-Run:

```bash
make wf-import-dry WORKFLOW=workflows/<datei>.json
```

### 4) Push nach n8n (optional)

```bash
make push-one WORKFLOW=workflows/<datei>.json
```

## Regeln für direkte Änderungen an `workflows/*.json` (nur wenn nötig)

Direkte Änderungen sind nur erlaubt für Inhalte, die **nicht** exportiert werden, z. B.:

- Node-Positionen, Verbindungen, Settings, non-string Parameter, etc.

Wichtige Schutzregel:

- **Nach solchen JSON-Änderungen darf der Agent NICHT automatisch `wf-export` ausführen.**
  - Grund: Ein Export nach direkten JSON-Änderungen kann Editor-Dateien „überholen“ und spätere Imports überschreiben dann wieder „neu mit alt“.

Wenn ein Export zwingend notwendig ist (z. B. neue Node/Key wird erst dadurch sichtbar):

- Der Agent soll das **explizit ankündigen** und die Konsequenz beschreiben.
- Idealerweise erst nach einem `wf-import-dry` und nur mit Nutzerbestätigung.

## Konflikt-/Drift-Schutz (Import)

Beim `wf-import` gibt es einen Drift-Check:

- Wenn das Feld in `workflows/*.json` seit dem Export verändert wurde, bricht der Import ab.
- **Kein `--force` verwenden**, außer der Nutzer fordert es ausdrücklich (bewusstes Überschreiben).

## Sicherheit

- **Keine Secrets exportieren/committen**: Authorization/Bearer/API Keys gehören nicht in `workflow_editor/`.
- Wenn im Workflow dennoch Secrets im Klartext stehen, soll der Agent sie **nicht weiter verteilen** und stattdessen auf Credentials/Env-Variablen umstellen (nach Rücksprache).


