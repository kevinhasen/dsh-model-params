# dsh-model-params

Per-model parameter editor inside the DeepSeek Harness model menu: context window, max output, reasoning-level declarations (persisted to the `llm-pi-ai` provider config), plus the session thinking toggle and reasoning effort. Renders entirely through the host's official extension seats — no custom overlay — and rolls back every config write on uninstall.

Requires DSH 0.3.0-rc.1 or newer (verified against 0.3.0-rc.1 / rc.2 / rc.3).

See [docs/DETAIL.md](docs/DETAIL.md) for usage, compatibility, and limits.
