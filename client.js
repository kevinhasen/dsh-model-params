window.__ModuleLoader__.load({
  id: 'dsh-model-params',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useMemo, useEffect, useRef, useSyncExternalStore } = React;

    const NS = 'dsh-model-params';
    const PANE_KEY = 'dmp.params';
    const SETTINGS_ENTRY = 'llm-pi-ai';
    const LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
    const LEVEL_CHOICES = ['low', 'medium', 'high', 'xhigh', 'max'];
    const CONTEXT_PRESETS = [
      { label: '128K', value: 128000 },
      { label: '256K', value: 256000 },
      { label: '512K', value: 512000 },
      { label: '1M', value: 1000000 },
    ];
    const DEFAULT_CONTEXT_WINDOW = 262144;

    const zh = {
      'edit.aria': '编辑模型参数',
      'pane.title': '模型参数',
      'panel.context': '上下文',
      'panel.contextDefault': '默认',
      'panel.thinking': '思考模式',
      'panel.thinkingSwitch': '开启思考',
      'panel.willDeclare': '该模型未声明思考档位，点击开关或档位将自动写入配置。',
      'panel.noProvider': '该提供方不支持编辑模型配置（如官方账号模型）。',
      'panel.readonly': '当前配置不可写。',
      'panel.refused': '写入被拒绝：配置可能已被其他修改更新，请重试。',
      'panel.busy': '应用中…',
      'level.off': '关闭',
      'level.minimal': '极简',
      'level.low': '低',
      'level.medium': '中',
      'level.high': '高',
      'level.xhigh': '超高',
      'level.max': '最大',
    };
    const en = {
      'edit.aria': 'Edit model parameters',
      'pane.title': 'Model parameters',
      'panel.context': 'Context',
      'panel.contextDefault': 'Default',
      'panel.thinking': 'Thinking',
      'panel.thinkingSwitch': 'Thinking',
      'panel.willDeclare': 'This model declares no reasoning levels; clicking the toggle or a level writes them to the config.',
      'panel.noProvider': 'This provider does not support config editing here (e.g. the official account).',
      'panel.readonly': 'The configuration is not writable.',
      'panel.refused': 'Write refused: the config may have changed elsewhere; please retry.',
      'panel.busy': 'Applying…',
      'level.off': 'Off',
      'level.minimal': 'Minimal',
      'level.low': 'Low',
      'level.medium': 'Medium',
      'level.high': 'High',
      'level.xhigh': 'Extra high',
      'level.max': 'Max',
    };

    /* ---------- helpers ---------- */
    function isRecord(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    }
    function positiveInteger(value) {
      return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined;
    }
    function formatCapacity(value) {
      if (!Number.isInteger(value) || value <= 0) return String(value);
      if (value % 1000000 === 0) return (value / 1000000) + 'M';
      if (value % 1000 === 0) return (value / 1000) + 'K';
      return String(value);
    }
    /** Merge needed levels into the existing wire map, preserving custom values. */
    function mergedEfforts(existing, needLevels, includeOff, offWire) {
      const known = isRecord(existing) ? existing : {};
      const result = {};
      const ordered = LEVELS.filter(level =>
        Object.prototype.hasOwnProperty.call(known, level) || needLevels.has(level) || (includeOff && level === 'off'));
      for (const level of ordered) {
        const current = known[level];
        if (typeof current === 'string' && current.length > 0) result[level] = current;
        else if (level === 'off') result.off = offWire ?? null;
        else result[level] = level;
      }
      return result;
    }
    function sameWire(a, b) {
      return JSON.stringify(a) === JSON.stringify(b);
    }

    /* ---------- styles ---------- */
    const LABEL_CSS = `
.dmp-label{display:inline-flex;align-items:center;gap:4px;min-width:0;white-space:nowrap;}
.dmp-name{min-width:0;overflow:hidden;text-overflow:ellipsis;}
.dmp-badge{display:inline-flex;align-items:center;flex:none;padding:0 6px;border-radius:var(--dsw-radius-sm,4px);font-size:11px;line-height:16px;font-weight:500;}
.dmp-badgeNeutral{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);}
.dmp-badgeInfo{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--dsw-alias-brand-primary);}
.dmp-badgeSuccess{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent);color:var(--dsw-alias-state-success-primary);}
.dmp-badgeWarning{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,transparent);color:var(--dsw-alias-state-warn-primary);}
.dmp-edit{display:inline-flex;align-items:center;justify-content:center;flex:none;width:18px;height:18px;border-radius:var(--dsw-radius-sm,4px);color:var(--dsw-alias-label-caption,var(--dsw-alias-label-secondary));cursor:pointer;outline:none;}
.dmp-edit:hover,.dmp-edit:focus-visible{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);}
.dmp-edit svg{width:12px;height:12px;}
`;
    /* Rows render inside host surfaces — the drilled model-menu pane, or the
       inline flyout under a model row — so they contribute rows and copy only,
       never their own surface, position, or backdrop. */
    const ROWS_CSS = LABEL_CSS + `
.dmp-pane{box-sizing:border-box;display:flex;flex-direction:column;gap:2px;min-width:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);}
.dmp-sectionLabel{margin:0;padding:6px 8px;font-size:11px;line-height:15px;font-weight:600;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));}
.dmp-divider{height:0.5px;margin:3px 8px;background:var(--dsw-alias-border-l2);}
.dmp-row{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;border:none;border-radius:var(--dsw-radius-md,6px);background:transparent;color:inherit;font-size:13px;line-height:20px;font-family:inherit;text-align:left;cursor:pointer;outline:none;}
.dmp-row:focus-visible{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));}
@media (hover:hover){.dmp-row:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2));}}
.dmp-row:disabled{color:var(--dsw-alias-label-dimmed,var(--dsw-alias-label-secondary));cursor:default;}
.dmp-rowLabel{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dmp-rowHint{flex:none;font-size:11px;color:var(--dsw-alias-label-caption,var(--dsw-alias-label-secondary));}
.dmp-check{display:grid;place-items:center;flex:0 0 14px;color:var(--dsw-alias-label-primary);}
.dmp-check svg{width:14px;height:14px;}
.dmp-checkEmpty{flex:0 0 14px;}
.dmp-switch{position:relative;flex:0 0 auto;width:32px;height:18px;padding:0;border:none;border-radius:9px;background:var(--dsw-alias-border-l2);cursor:pointer;transition:background 120ms ease;}
.dmp-row[aria-checked="true"] .dmp-switch{background:var(--dsw-alias-state-success-primary,var(--dsw-alias-brand-primary));}
.dmp-row:disabled .dmp-switch{opacity:.5;cursor:default;}
.dmp-knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-bg-overlay);transition:left 120ms ease;}
.dmp-row[aria-checked="true"] .dmp-switch .dmp-knob{left:16px;}
.dmp-hint{margin:0;padding:4px 8px 6px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-caption,var(--dsw-alias-label-secondary));}
.dmp-error{margin:0;padding:4px 8px 6px;font-size:11px;line-height:16px;color:var(--dsw-alias-state-error-primary);}
.dmp-flyout{box-sizing:border-box;display:flex;flex-direction:column;gap:2px;margin:4px 0 2px;padding:4px 0 2px;border-top:0.5px solid var(--dsw-alias-border-l2);border-bottom:0.5px solid var(--dsw-alias-border-l2);font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);}
`;

    function PencilIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('path', { d: 'M11.3 2.3a1.6 1.6 0 0 1 2.3 2.3L5.4 12.8 2 14l1.2-3.4z' }),
        h('path', { d: 'M9.8 3.8l2.3 2.3' }),
      );
    }
    function CheckIcon() {
      return h('span', { className: 'dmp-check' },
        h('svg', { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
          h('path', { d: 'M3 8.5l3.2 3.2L13 5' })));
    }
    function ChevronIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { width: 12, height: 12 },
      },
        h('path', { d: 'M6 3.5L10.5 8 6 12.5' }),
      );
    }
    function Badge({ badge, resolveText }) {
      const tone = badge.tone === 'info' ? 'Info' : badge.tone === 'success' ? 'Success' : badge.tone === 'warning' ? 'Warning' : 'Neutral';
      return h('span', { className: 'dmp-badge dmp-badge' + tone }, resolveText(badge.text));
    }

    /* ---------- journaled write path ---------- */
    /** Presence-aware snapshot of the plugin-managed fields. */
    function fieldsSnapshot(entry) {
      const source = isRecord(entry) ? entry : {};
      return {
        cwPresent: Object.prototype.hasOwnProperty.call(source, 'contextWindow'),
        cw: source.contextWindow,
        rePresent: Object.prototype.hasOwnProperty.call(source, 'reasoningEfforts'),
        re: source.reasoningEfforts,
        compatPresent: Object.prototype.hasOwnProperty.call(source, 'compat'),
        compat: source.compat,
      };
    }

    /**
     * One journaled model-config write: record original + intended values in the
     * plugin's own settings namespace FIRST (the Host half rolls them back on
     * uninstall), then apply the llm-pi-ai change.
     * @returns {{ok: boolean, message?: string}}
     */
    async function applyModelWrite(deps, providerId, modelId, transform) {
      const { form, ownForm, t } = deps;
      // Read the freshest llm snapshot: consecutive writes in one action
      // (role fix + level declaration) must not clobber each other.
      const liveSnap = form.getSnapshot();
      const liveProviders = liveSnap.value && liveSnap.value.providers;
      const liveProfile = isRecord(liveProviders) ? liveProviders[providerId] : undefined;
      const liveEditable = liveSnap.status === 'ready' && liveSnap.writable && isRecord(liveProfile);
      if (!liveEditable) return { ok: false, message: liveSnap.writable ? t('panel.noProvider') : t('panel.readonly') };
      const ownSnap = ownForm.getSnapshot();
      if (ownSnap.status !== 'ready' || !ownSnap.writable) return { ok: false, message: t('panel.readonly') };
      const existingModels = Array.isArray(liveProfile.models) ? liveProfile.models : [];
      const raw = existingModels.find(m => isRecord(m) && m.id === modelId);
      const next = transform(isRecord(raw) ? { ...raw } : { id: modelId });
      const journal = (ownSnap.value && isRecord(ownSnap.value.journal)) ? ownSnap.value.journal : {};
      const key = providerId + '/' + modelId;
      let record = null;
      try { record = journal[key] !== undefined ? JSON.parse(journal[key]) : null; } catch { record = null; }
      if (!isRecord(record) || !isRecord(record.orig)) {
        record = { entryPresent: isRecord(raw), orig: fieldsSnapshot(raw), wrote: null };
      }
      record.wrote = fieldsSnapshot(next);
      try {
        const journaled = await ownForm.mutate(
          [{ op: 'set', path: ['journal', key], value: JSON.stringify(record) }],
          ownSnap.revision,
        );
        if (!journaled) return { ok: false, message: t('panel.refused') };
        let found = false;
        const nextModels = existingModels.map(m => {
          if (isRecord(m) && m.id === modelId) { found = true; return next; }
          return m;
        });
        if (!found) nextModels.push(next);
        const accepted = await form.mutate(
          [{ op: 'set', path: ['providers', providerId, 'models'], value: JSON.parse(JSON.stringify(nextModels)) }],
          liveSnap.revision,
        );
        if (!accepted) return { ok: false, message: t('panel.refused') };
        return { ok: true };
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error) };
      }
    }

    /**
     * pi-ai sends the system prompt as `developer` for reasoning models on
     * endpoints outside its non-standard table (e.g. Bailian), which those
     * endpoints reject with a 400. Thinking writes are safe on table-listed
     * endpoints, or once the model config explicitly fixed the role.
     */
    const SAFE_BASEURL = /api\.z\.ai|open\.bigmodel\.cn|deepseek\.com|api\.moonshot\.|api\.together\.(ai|xyz)|api\.x\.ai|chutes\.ai|integrate\.api\.nvidia\.com|cerebras\.ai|opencode\.ai|api\.cloudflare\.com|gateway\.ai\.cloudflare\.com|api\.ant-ling\.com/i;
    const SAFE_PROVIDERS = ['zai', 'zai-coding-cn', 'deepseek', 'moonshotai', 'moonshotai-cn', 'together', 'xai', 'nvidia', 'cerebras', 'opencode', 'cloudflare-workers-ai', 'cloudflare-ai-gateway', 'ant-ling'];

    function roleSafe(providerId, profile, entry) {
      const baseUrl = profile && typeof profile.baseURL === 'string' ? profile.baseURL : '';
      return SAFE_PROVIDERS.includes(providerId)
        || SAFE_BASEURL.test(baseUrl)
        || (entry !== undefined && isRecord(entry.compat) && entry.compat.supportsDeveloperRole === false);
    }
    /** Bailian/DashScope: off must ship `none` (maps to enable_thinking=false). */
    function bailianOffWire(profile) {
      const baseUrl = profile && typeof profile.baseURL === 'string' ? profile.baseURL : '';
      return /aliyuncs\.com|dashscope/i.test(baseUrl) ? 'none' : null;
    }

    /** Declare the needed levels in the model config (idempotent). */
    async function ensureLevels(deps, providerId, modelId, profile, needLevels, includeOff) {
      const { form, t } = deps;
      const live = form.getSnapshot();
      const liveProviders = live.value && live.value.providers;
      const liveProfile = isRecord(liveProviders) ? liveProviders[providerId] : undefined;
      if (live.status !== 'ready' || !live.writable || !isRecord(liveProfile)) {
        return { ok: false, message: live.writable ? t('panel.noProvider') : t('panel.readonly') };
      }
      const liveEntry = Array.isArray(liveProfile.models)
        ? liveProfile.models.find(m => isRecord(m) && m.id === modelId)
        : undefined;
      const existing = liveEntry && liveEntry.reasoningEfforts;
      const merged = mergedEfforts(existing, needLevels, includeOff, bailianOffWire(liveProfile));
      if (existing !== false && isRecord(existing) && sameWire(merged, existing)) return { ok: true };
      return applyModelWrite(deps, providerId, modelId, next => {
        next.reasoningEfforts = merged;
        return next;
      });
    }

    async function ensureRoleSafe(deps, providerId, modelId, profile, entry) {
      if (roleSafe(providerId, profile, entry)) return { ok: true };
      return applyModelWrite(deps, providerId, modelId, next => {
        next.compat = { ...(isRecord(next.compat) ? next.compat : {}), supportsDeveloperRole: false };
        return next;
      });
    }

    /** Map a directory.select outcome to the action result shape. */
    function selectOutcome(result, t) {
      if (result === undefined) return { ok: false, message: t('panel.noProvider') };
      if (result.ok) return { ok: true };
      return { ok: false, message: result.error ? result.error.message : '' };
    }

    /**
     * Submit through the shared session directory. Addressed subagent sessions
     * throw inside `select` (modelSelectable), so the failure is caught here and
     * surfaced as an ordinary panel message instead of breaking the render.
     */
    async function selectInDirectory(directory, selection) {
      try {
        return await directory.select(selection);
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error) };
      }
    }

    /* ---------- parameter rows (shared by the pane and the inline flyout) ---------- */
    function ParamRows(props) {
      const { profile, entry, capEditable, formSnap, reasoning, efforts, busy, locked, saving,
        explicitlyDisabled, toggleOn, selectedLevel, levelChoices, contextActive, inheritContext,
        actions, t, reportFailure, setSaving, msg, setMsg } = props;
      const disabled = busy || locked || saving;
      const contextRows = CONTEXT_PRESETS.map(preset => ({ key: String(preset.value), label: preset.label, value: preset.value }));
      if (contextActive !== undefined && !CONTEXT_PRESETS.some(p => p.value === contextActive)) {
        contextRows.push({ key: 'custom', label: formatCapacity(contextActive), value: contextActive });
      }
      const run = async (thunk) => {
        setMsg(null);
        setSaving(true);
        try {
          const outcome = await thunk();
          if (outcome && outcome.ok === false && outcome.message) {
            setMsg(outcome.message);
            if (reportFailure !== undefined) reportFailure(outcome.message);
          }
        } finally {
          setSaving(false);
        }
      };
      return h(React.Fragment, null,
        h('p', { className: 'dmp-sectionLabel' }, t('panel.context')),
        h('button', {
          type: 'button', role: 'menuitemradio', 'aria-checked': contextActive === undefined,
          className: 'dmp-row', disabled: disabled,
          onClick: () => { void run(() => actions.chooseContext(null)); },
        },
          contextActive === undefined ? h(CheckIcon) : h('span', { className: 'dmp-checkEmpty' }),
          h('span', { className: 'dmp-rowLabel' }, t('panel.contextDefault')),
          h('span', { className: 'dmp-rowHint' }, formatCapacity(inheritContext)),
        ),
        contextRows.map(row => h('button', {
          key: row.key,
          type: 'button', role: 'menuitemradio', 'aria-checked': contextActive === row.value,
          className: 'dmp-row', disabled: disabled,
          onClick: () => { void run(() => actions.chooseContext(row.value)); },
        },
          contextActive === row.value ? h(CheckIcon) : h('span', { className: 'dmp-checkEmpty' }),
          h('span', { className: 'dmp-rowLabel' }, row.label),
        )),
        !capEditable ? h('p', { className: 'dmp-hint' }, formSnap.writable ? t('panel.noProvider') : t('panel.readonly')) : null,
        h('div', { className: 'dmp-divider' }),
        h('p', { className: 'dmp-sectionLabel' }, t('panel.thinking')),
        h('button', {
          type: 'button', role: 'switch', 'aria-checked': toggleOn,
          className: 'dmp-row', disabled: disabled,
          onClick: () => { void run(() => (toggleOn ? actions.turnOff() : actions.turnOn())); },
        },
          h('span', { className: 'dmp-rowLabel' }, t('panel.thinkingSwitch')),
          h('span', { className: 'dmp-switch', 'aria-hidden': true, tabIndex: -1 }, h('span', { className: 'dmp-knob' })),
        ),
        toggleOn ? levelChoices.map(level => h('button', {
          key: level,
          type: 'button', role: 'menuitemradio', 'aria-checked': selectedLevel === level,
          className: 'dmp-row', disabled: disabled,
          onClick: () => { void run(() => actions.chooseLevel(level)); },
        },
          selectedLevel === level ? h(CheckIcon) : h('span', { className: 'dmp-checkEmpty' }),
          h('span', { className: 'dmp-rowLabel' }, t('level.' + level)),
          h('span', { className: 'dmp-rowHint' }, level),
        )) : null,
        reasoning === undefined && capEditable && !explicitlyDisabled
          ? h('p', { className: 'dmp-hint' }, t('panel.willDeclare'))
          : null,
        disabled ? h('p', { className: 'dmp-hint' }, t('panel.busy')) : null,
        msg === null ? null : h('p', { className: 'dmp-error', role: 'alert' }, msg),
      );
    }

    /* ---------- root-menu entry opening the drilled pane for the current model ---------- */
    function ModelParamsOption(props) {
      const { directory, locked, openPane, t } = props;
      // The pane edits the session's CURRENT model — say so on the row.
      const current = useSyncExternalStore(fn => directory.store.subscribe(fn), () => directory.store.getSnapshot()).current;
      return h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'dmp-row',
        disabled: locked,
        'data-model-menu-pane': PANE_KEY,
        onClick: () => { openPane({ key: PANE_KEY, title: t('pane.title') }); },
      },
        h('span', { className: 'dmp-edit', 'aria-hidden': true }, h(PencilIcon)),
        h('span', { className: 'dmp-rowLabel' }, t('pane.title')),
        h('span', { className: 'dmp-rowHint', 'aria-hidden': true },
          current === null ? '' : current.model, '\u00A0', h(ChevronIcon)),
      );
    }

    /* ---------- per-model derived state (pane and pencil share it) ---------- */
    function useParamsModel(directory, form, providerId, modelId) {
      const state = useSyncExternalStore(fn => directory.store.subscribe(fn), () => directory.store.getSnapshot());
      const formSnap = useSyncExternalStore(fn => form.subscribe(fn), () => form.getSnapshot());
      const current = state.current;
      const isCurrent = current !== null && current.provider === providerId && current.model === modelId;
      const catalogModel = useMemo(() => {
        const group = state.groups.find(g => g.id === providerId);
        return group && group.models.find(m => m.id === modelId);
      }, [state.groups, providerId, modelId]);
      const reasoning = catalogModel && catalogModel.reasoning;
      const efforts = (reasoning && reasoning.efforts) || [];
      const providers = formSnap.value && formSnap.value.providers;
      const profile = isRecord(providers) ? providers[providerId] : undefined;
      const capEditable = formSnap.status === 'ready' && formSnap.writable && isRecord(profile);
      const entry = capEditable && Array.isArray(profile.models)
        ? profile.models.find(m => isRecord(m) && m.id === modelId)
        : undefined;
      const displayedEffort = isCurrent
        ? (current.reasoningEffort ?? (reasoning && reasoning.defaultEffort))
        : (reasoning && reasoning.defaultEffort);
      const levelChoices = useMemo(() => {
        const extra = efforts.map(e => e.id).filter(id => id !== 'off' && !LEVEL_CHOICES.includes(id));
        return LEVEL_CHOICES.concat(extra);
      }, [efforts]);
      return {
        busy: state.status === 'selecting',
        formSnap, profile, entry, capEditable, reasoning, efforts,
        explicitlyDisabled: entry !== undefined && entry.reasoningEfforts === false,
        hasOff: efforts.some(e => e.id === 'off'),
        toggleOn: reasoning !== undefined ? displayedEffort !== 'off' : false,
        selectedLevel: reasoning !== undefined
          ? (displayedEffort !== undefined && displayedEffort !== 'off' ? displayedEffort : 'high')
          : 'high',
        levelChoices,
        contextActive: positiveInteger(entry && entry.contextWindow),
        inheritContext: positiveInteger(profile && profile.defaultContextWindow) ?? DEFAULT_CONTEXT_WINDOW,
      };
    }

    /** The four panel actions over one model's config + the shared selection verb. */
    function buildActions(model, deps, select, providerId, modelId) {
      const { form, ownForm, t } = deps;
      return {
        chooseContext(value) {
          return applyModelWrite(deps, providerId, modelId, next => {
            delete next.contextWindow;
            if (value !== null) next.contextWindow = value;
            return next;
          });
        },
        async chooseLevel(level) {
          const safe = await ensureRoleSafe(deps, providerId, modelId, model.profile, model.entry);
          if (!safe.ok) return safe;
          if (model.reasoning === undefined || model.explicitlyDisabled || !model.efforts.some(e => e.id === level)) {
            const declared = await ensureLevels(deps, providerId, modelId, model.profile, new Set([level]), true);
            if (!declared.ok) return declared;
          }
          return selectOutcome(await select({ provider: providerId, model: modelId, reasoningEffort: level }), t);
        },
        async turnOn() {
          const safe = await ensureRoleSafe(deps, providerId, modelId, model.profile, model.entry);
          if (!safe.ok) return safe;
          const target = LEVEL_CHOICES.includes(model.selectedLevel) ? model.selectedLevel : 'high';
          if (model.reasoning === undefined || model.explicitlyDisabled) {
            const declared = await ensureLevels(deps, providerId, modelId, model.profile, new Set(LEVEL_CHOICES), true);
            if (!declared.ok) return declared;
          } else if (!model.efforts.some(e => e.id === target)) {
            const declared = await ensureLevels(deps, providerId, modelId, model.profile, new Set([target]), true);
            if (!declared.ok) return declared;
          }
          return selectOutcome(await select({ provider: providerId, model: modelId, reasoningEffort: target }), t);
        },
        async turnOff() {
          const safe = await ensureRoleSafe(deps, providerId, modelId, model.profile, model.entry);
          if (!safe.ok) return safe;
          if (model.reasoning !== undefined) {
            if (!model.hasOff) {
              const declared = await ensureLevels(deps, providerId, modelId, model.profile, new Set(), true);
              if (!declared.ok) return declared;
            }
            return selectOutcome(await select({ provider: providerId, model: modelId, reasoningEffort: 'off' }), t);
          }
          return applyModelWrite(deps, providerId, modelId, next => {
            next.reasoningEfforts = false;
            return next;
          });
        },
      };
    }

    /* ---------- drilled pane body (host menu detail pane, current model) ---------- */
    function ParamsPane(props) {
      const { directory, form, ownForm, t, locked, reportFailure, select } = props;
      const [saving, setSaving] = useState(false);
      const [msg, setMsg] = useState(null);
      const state = useSyncExternalStore(fn => directory.store.subscribe(fn), () => directory.store.getSnapshot());
      const current = state.current;
      // Hooks first, unconditionally: the pane can mount before the catalog
      // resolves, so `current` may still be null on an early render.
      const scoped = useParamsModel(directory, form, current?.provider ?? '', current?.model ?? '');
      const actions = buildActions(scoped, { form, ownForm, t }, select, current?.provider ?? '', current?.model ?? '');
      if (current === null) return null;
      return h('div', { className: 'dmp-pane', role: 'group', 'aria-label': t('pane.title') },
        h('style', null, ROWS_CSS),
        h(ParamRows, Object.assign({}, scoped, {
          actions, t, locked, saving, setSaving, msg, setMsg, reportFailure,
          busy: scoped.busy,
        })),
      );
    }

    /* ---------- model label: name + badge + per-row pencil with inline flyout ---------- */
    function ModelLabel(props) {
      const { provider, model, placement, directory, form, ownForm, t, select, resolveText } = props;
      const [open, setOpen] = useState(false);
      const [saving, setSaving] = useState(false);
      const [msg, setMsg] = useState(null);
      const headRef = useRef(null);
      const showEdit = placement === 'option';

      const params = useParamsModel(directory, form, provider.id, model.id);
      const actions = buildActions(params, { form, ownForm, t }, select, provider.id, model.id);
      const busy = params.busy;

      // The flyout lives inside the host menu subtree, so the host owns outside
      // click and Escape; this panel only manages its own collapse.
      useEffect(() => {
        if (!open || headRef.current === null) return;
        const first = headRef.current.querySelector('button:not([disabled])');
        (first !== null ? first : headRef.current).focus();
      }, [open]);

      const name = h('span', { className: 'dmp-name' }, model.name);
      const badge = model.badge === undefined ? null : h(Badge, { badge: model.badge, resolveText });
      return h(React.Fragment, null,
        h('style', null, ROWS_CSS),
        h('span', { className: 'dmp-label' },
          placement === 'trigger' ? [badge, name] : [name, badge],
          showEdit ? h('span', {
            role: 'button',
            tabIndex: 0,
            className: 'dmp-edit',
            'aria-label': t('edit.aria'),
            'aria-expanded': open,
            onClick: (event) => { event.stopPropagation(); setOpen(v => !v); },
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                setOpen(v => !v);
              }
            },
          }, h(PencilIcon)) : null,
        ),
        open ? h('div', {
          ref: headRef,
          className: 'dmp-flyout',
          role: 'group',
          'aria-label': t('pane.title'),
          tabIndex: -1,
          onClick: (event) => { event.stopPropagation(); },
          onKeyDown: (event) => {
            event.stopPropagation();
            if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
          },
        },
          h(ParamRows, Object.assign({}, params, {
            actions, t, locked: false, saving, setSaving, msg, setMsg,
            busy,
          })),
        ) : null,
      );
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'modelDirectories'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-model-params: dictionaries');
        // Same reference the framework hands registered components as `t`.
        const t = ctx.locale.bind(NS);

        // Root-menu entry drilling into the pane surface. `slots.inject` defers
        // registration until the owner declares each key, so hosts without the
        // pane seat (before DSH 0.3.0-rc.1) simply never run these callbacks and
        // keep only the per-row pencil below.
        ctx.slots.inject('conversation.input.model.options', sessionId => {
          const directory = ctx.modelDirectories.directoryFor(sessionId);
          return {
            t,
            directory,
            form: ctx.configForms.get(SETTINGS_ENTRY),
            ownForm: ctx.configForms.get(NS),
            select: async selection => selectOutcome(await selectInDirectory(directory, selection), t),
          };
        }, (props) => {
          // Subagent sessions cannot switch models (the Host rejects them), so
          // hide every editing affordance there — same guard agent-team uses.
          if (props.useSession(snapshot => snapshot.subagent !== undefined)) return null;
          return h(ModelParamsOption, props);
        });

        // Drilled pane: full parameter editor for the session's current model.
        ctx.slots.inject('conversation.input.model.pane', sessionId => {
          const directory = ctx.modelDirectories.directoryFor(sessionId);
          return {
            t,
            directory,
            form: ctx.configForms.get(SETTINGS_ENTRY),
            ownForm: ctx.configForms.get(NS),
            select: async selection => selectOutcome(await selectInDirectory(directory, selection), t),
          };
        }, (props) => h(ParamsPane, props));

        // Per-row pencil: the same editor inline under that model row.
        ctx.slots.inject('conversation.input.model.label', sessionId => {
          const directory = ctx.modelDirectories.directoryFor(sessionId);
          return {
            t,
            directory,
            form: ctx.configForms.get(SETTINGS_ENTRY),
            ownForm: ctx.configForms.get(NS),
            select: async selection => selectOutcome(await selectInDirectory(directory, selection), t),
            resolveText: text => ctx.locale.resolveText(text),
          };
        }, (props) => h(ModelLabel, props));
      },
    };
  },
});
