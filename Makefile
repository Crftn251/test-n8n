.PHONY: help env pull pull-active pull-clean push push-dry push-allow-active push-one push-one-dry push-one-allow-active wf-export wf-import wf-import-dry wf-import-select wf-import-multi

help:
	@echo ""
	@echo "n8n Workflow Sync"
	@echo ""
	@echo "Targets:"
	@echo "  make env              # erstellt .env aus env.example (nur wenn .env fehlt)"
	@echo "  make pull             # pullt alle Workflows nach workflows/"
	@echo "  make pull-active       # pullt nur aktive Workflows"
	@echo "  make pull-clean        # loescht workflows/*.json und pullt danach"
	@echo "  make push              # pusht Workflows (active wird NICHT geaendert)"
	@echo "  make push-dry          # dry-run (schreibt nichts nach n8n)"
	@echo "  make push-allow-active # pusht und uebernimmt active aus der Datei"
	@echo "  make push-one          # pusht genau EINEN Workflow (interaktive Auswahl; oder WORKFLOW=<datei>)"
	@echo "  make push-one-dry      # wie push-one, aber dry-run"
	@echo "  make push-one-allow-active # wie push-one, aber active wird uebernommen"
	@echo ""
	@echo "Workflow Editor:"
	@echo "  make wf-export         # exportiert Prompts/Code/Schema aus EINEM Workflow nach workflow_editor/ (interaktiv; oder WORKFLOW=<datei>)"
	@echo "  make wf-import         # merged Dateien aus workflow_editor/ zurueck in die Workflow-JSON (interaktiv; oder WORKFLOW=<datei>)"
	@echo "  make wf-import-select  # wie wf-import, aber erzwingt interaktive Auswahl (genau 1)"
	@echo "  make wf-import-multi   # interaktiv mehrere Workflows wählen (Format 1,3-5) und mergen"
	@echo "  make wf-import-dry     # wie wf-import, aber schreibt die JSON nicht (zeigt nur Anzahl Updates)"
	@echo ""

env:
	@test -f .env || (cp env.example .env && echo "OK: .env erstellt (bitte N8N_BASE_URL und N8N_API_KEY eintragen)")

pull:
	node ./scripts/n8n-sync.mjs pull

pull-active:
	node ./scripts/n8n-sync.mjs pull --active

pull-clean:
	node ./scripts/n8n-sync.mjs pull --clean

push:
	node ./scripts/n8n-sync.mjs push

push-dry:
	node ./scripts/n8n-sync.mjs push --dry-run

push-allow-active:
	node ./scripts/n8n-sync.mjs push --allow-active-change

push-one:
	@if [ -n "$(WORKFLOW)" ]; then \
		node ./scripts/n8n-sync.mjs push --file "$(WORKFLOW)"; \
	else \
		node ./scripts/n8n-sync.mjs push --interactive; \
	fi

push-one-dry:
	@if [ -n "$(WORKFLOW)" ]; then \
		node ./scripts/n8n-sync.mjs push --dry-run --file "$(WORKFLOW)"; \
	else \
		node ./scripts/n8n-sync.mjs push --dry-run --interactive; \
	fi

push-one-allow-active:
	@if [ -n "$(WORKFLOW)" ]; then \
		node ./scripts/n8n-sync.mjs push --allow-active-change --file "$(WORKFLOW)"; \
	else \
		node ./scripts/n8n-sync.mjs push --allow-active-change --interactive; \
	fi

wf-export:
	@if [ -n "$(WORKFLOW)" ]; then \
		node ./scripts/workflow-editor.mjs export --file "$(WORKFLOW)"; \
	else \
		node ./scripts/workflow-editor.mjs export --interactive; \
	fi

wf-import:
	@if [ -n "$(WORKFLOW)" ]; then \
		node ./scripts/workflow-editor.mjs import --file "$(WORKFLOW)"; \
	else \
		node ./scripts/workflow-editor.mjs import --interactive; \
	fi

wf-import-select:
	node ./scripts/workflow-editor.mjs import --interactive

wf-import-multi:
	node ./scripts/workflow-editor.mjs import --interactive --multi

wf-import-dry:
	@if [ -n "$(WORKFLOW)" ]; then \
		node ./scripts/workflow-editor.mjs import --dry-run --file "$(WORKFLOW)"; \
	else \
		node ./scripts/workflow-editor.mjs import --dry-run --interactive; \
	fi


