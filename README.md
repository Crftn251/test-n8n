## n8n Workflow Sync (Pull / Edit / Push)

Dieses Repo speichert n8n-Workflows als **JSON-Dateien** im Ordner `workflows/`.
Du kannst Workflows aus n8n **pullen**, in Cursor bearbeiten und anschließend wieder **pushen**.

### Voraussetzungen

- Node.js **>= 18**
- n8n **API-Key** (in n8n: **Einstellungen → n8n API**)

### Setup

1) Env-Datei anlegen:

- Kopiere `env.example` nach `.env` und trage Werte ein:
  - `N8N_BASE_URL` (z. B. `https://n8n.example.com` oder mit Subpath `https://example.com/n8n`)
  - `N8N_API_KEY` (steht in 1Password im Eintrag **n8n (kloud24)** unter dem Feld `N8N_API_KEY`)

Optional (automatisch nur wenn `.env` noch nicht existiert):

```bash
make env
```

2) Workflows pullen:

```bash
make pull
```

Nur aktive Workflows:

```bash
make pull-active
```

Workflows-Ordner vor dem Pull aufräumen (löscht `workflows/*.json`):

```bash
make pull-clean
```

### Workflows bearbeiten

Die Workflows liegen als einzelne Dateien unter `workflows/*.json`.

### Workflow Editor (Prompts/Code als Dateien statt JSON-Strings)

Um große „String-Felder“ (z. B. `jsCode`, LangChain-Prompts, StickyNotes, JSON-Schemas) **übersichtlich**
zu bearbeiten, kannst du sie in **echte Dateien** auslagern.

Export (interaktiv auswählen oder `WORKFLOW=...`):

```bash
make wf-export
```

Das schreibt nach `workflow_editor/<id__slug>/`:

- `nodes/<nodeName__nodeId>/jsCode.js`
- `nodes/<nodeName__nodeId>/text.md`
- `nodes/<nodeName__nodeId>/inputSchema.json`
- usw.
- plus `manifest.json` (Zuordnung) und `nodes/index.json` (Übersicht)

Import / Merge zurück in die originale Workflow-Datei:

```bash
make wf-import WORKFLOW=workflows/<datei>.json
```

Interaktiv auswählen (ein Workflow):

```bash
make wf-import
```

Interaktiv mehrere Workflows auswählen (Format: `1,3-5`):

```bash
make wf-import-multi
```

Dry-Run (zeigt nur wie viele Felder aktualisiert würden):

```bash
make wf-import-dry WORKFLOW=workflows/<datei>.json
```

Sicherheit:

- Es werden **nur** ausgewählte Felder exportiert/importiert.
- **Credentials/Secrets** werden nicht exportiert und beim Import nicht verändert.

### Workflows pushen

```bash
make push
```

Sicherer Testlauf (schreibt nichts nach n8n):

```bash
make push-dry
```

### Sicherheit / Verhalten

- **Active-Status wird beim Push standardmäßig NICHT verändert** (um versehentliches Aktivieren/Deaktivieren zu vermeiden).
- Wenn du den Active-Status aus der Datei übernehmen willst:

```bash
make push-allow-active
```


