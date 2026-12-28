// SPDX-License-Identifier: GPL-3.0-only
// /config/www/cop-scop-card.js
// COP/SCOP Card – LTS stats + GUI editor + aux heater + responsive table

/* eslint-disable no-console */

const CSC_VERSION = "1.5.0";

import { LitElement, html, css, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";

console.info(`[CSC] COP/SCOP Card v${CSC_VERSION} loaded`);

// -------------------- helpers --------------------
const fireEvent = (node, type, detail = {}) => {
  const ev = new Event(type, { bubbles: true, composed: true, cancelable: false });
  ev.detail = detail;
  node.dispatchEvent(ev);
  return ev;
};

const clampNumber = (v, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

const normLang = (hass, config) => {
  if (config?.language && config.language !== "auto") return config.language;
  const l = String(hass?.language || "en").toLowerCase();
  if (l.startsWith("cs")) return "cs";
  return "en";
};

const STRINGS = {
  cs: {
    category: "Kategorie",
    cop: "COP",
    scop: "SCOP",
    produced: "Δvýroba",
    consumed: "Δspotřeba",
    aux_from: "z toho přídavné topení",
    aux_heating: "topení",
    aux_dhw: "TUV",
    aux_total: "přídavné (celkem)",
    total_consumed: "Δspotřeba celkem",
    missing_cfg: "Chybí konfigurace – nastav kategorie v editoru.",
    loading: "Načítám…",
    stats_warn: "Nepodařilo se získat statistiky pro některé entity. Zkontroluj long-term statistics (state_class total/total_increasing, device_class energy).",
    mode_single: "Single",
    mode_table: "Table",
    show_class: "Zobrazovat energetickou třídu",
    colorize_table: "Barvit třídy v tabulce",
    class_mode: "Režim tříd",
    class_custom: "Custom (prahy COP/SCOP)",
    class_none: "None",
    class_eu: "EU space heating (orientačně)",
    class_eu_lt: "EU space heating LOW-TEMP (orientačně)",
    thresholds: "Prahy tříd (min COP/SCOP)",
    class_style: "Styl tříd (text + barva)",
    add_aux: "Přídavné topení – entita",
    add_aux2: "Přídavné topení #2 – entita",
    aux_included: "Přídavné topení je již zahrnuto ve spotřebě",
    add_aux_heat: "Přičíst teplo z přídavného topení, které snímač výroby neměří (COP 1)",
    produced_entity: "Výroba – entita",
    consumed_entity: "Spotřeba – entita",
    produced_scale: "Výroba – scale override do kWh",
    consumed_scale: "Spotřeba – scale override do kWh",
    aux_scale: "Aux #1 – scale override do kWh",
    aux2_scale: "Aux #2 – scale override do kWh",
    unit_warning: "Některé entity mají nepodporovanou jednotku. Nastav ručně scale override do kWh.",
    enabled: "Povoleno",
    name: "Název",
    refresh: "Refresh (min)",
    precision: "Desetinná místa",
    month_days: "Měsíc (dnů)",
    year_days: "Rok (dnů)",
    title: "Název",
    display: "Zobrazení",
    language: "Jazyk",
    lang_auto: "Auto (dle HA)",
    lang_cs: "Čeština",
    lang_en: "English",
  },
  en: {
    category: "Category",
    cop: "COP",
    scop: "SCOP",
    produced: "Δproduced",
    consumed: "Δconsumed",
    aux_from: "of which aux heater",
    aux_heating: "heating",
    aux_dhw: "DHW",
    aux_total: "aux (total)",
    total_consumed: "Δconsumed total",
    missing_cfg: "Missing config – set categories in the editor.",
    loading: "Loading…",
    stats_warn: "Unable to fetch statistics for some entities.",
    mode_single: "Single",
    mode_table: "Table",
    show_class: "Show energy class",
    colorize_table: "Colorize classes in table",
    class_mode: "Class mode",
    class_custom: "Custom (COP/SCOP thresholds)",
    class_none: "None",
    class_eu: "EU space heating (approx.)",
    class_eu_lt: "EU space heating LOW-TEMP (approx.)",
    thresholds: "Class thresholds (min COP/SCOP)",
    class_style: "Class style (label + color)",
    add_aux: "Aux heater – entity",
    add_aux2: "Aux heater #2 – entity",
    aux_included: "Aux heater already included in consumption",
    add_aux_heat: "Add auxiliary heat missing from the production sensor (COP 1)",
    produced_entity: "Produced – entity",
    consumed_entity: "Consumed – entity",
    produced_scale: "Produced scale override to kWh",
    consumed_scale: "Consumed scale override to kWh",
    aux_scale: "Aux #1 scale override to kWh",
    aux2_scale: "Aux #2 scale override to kWh",
    unit_warning: "Some entities use an unsupported unit. Set a manual scale override to kWh.",
    enabled: "Enabled",
    name: "Name",
    refresh: "Refresh (min)",
    precision: "Decimals",
    month_days: "Month (days)",
    year_days: "Year (days)",
    title: "Title",
    display: "Display",
    language: "Language",
    lang_auto: "Auto (HA)",
    lang_cs: "Czech",
    lang_en: "English",
  },
};

const t = (hass, key, config) => {
  const lang = normLang(hass, config);
  return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
};

// -------------------- default config --------------------
const DEFAULT_THRESHOLDS_CUSTOM = { "A+++": 4.5, "A++": 4.0, "A+": 3.5, "A": 3.0, "B": 2.7, "C": 2.4, "D": 2.1, "E": 1.8, "F": 1.5, "G": 0.0 };
const DEFAULT_CLASS_COLORS = { "A+++": "#00c853", "A++": "#64dd17", "A+": "#cddc39", "A": "#ffeb3b", "B": "#ffc107", "C": "#ff9800", "D": "#ff5722", "E": "#f44336", "F": "#d32f2f", "G": "#9e9e9e" };
const DEFAULT_CLASS_LABELS = { "A+++": "A+++", "A++": "A++", "A+": "A+", "A": "A", "B": "B", "C": "C", "D": "D", "E": "E", "F": "F", "G": "G" };

const CC_EU = 2.5;
const EU_TABLE1_ETA_S = { "A+++": 150, "A++": 125, "A+": 98, "A": 90, "B": 82, "C": 75, "D": 36, "E": 34, "F": 30, "G": 0 };
const EU_TABLE2_ETA_S = { "A+++": 175, "A++": 150, "A+": 123, "A": 115, "B": 107, "C": 100, "D": 61, "E": 59, "F": 55, "G": 0 };

const etaToScopThresholds = (etaMap) => {
  const out = {};
  Object.keys(etaMap).forEach((k) => { out[k] = (etaMap[k] * CC_EU) / 100; });
  return out;
};

const classThresholds = (config) => {
  if (!config.show_classes) return [];
  let thresholds;
  switch (config.class_mode) {
    case "custom": thresholds = config.custom_class_thresholds; break;
    case "eu_space_heating": thresholds = etaToScopThresholds(EU_TABLE1_ETA_S); break;
    case "eu_space_heating_lowtemp": thresholds = etaToScopThresholds(EU_TABLE2_ETA_S); break;
    default: return [];
  }
  return Object.entries(thresholds)
    .map(([cls, value]) => [cls, finiteNumber(value)])
    .filter(([, threshold]) => threshold != null)
    .sort((a, b) => b[1] - a[1]);
};

const pickClass = (ratio, thresholds) => {
  if (!Number.isFinite(ratio)) return null;
  return thresholds.find(([, threshold]) => ratio >= threshold)?.[0] ?? null;
};

const formatNum = (v, precision) => (v == null || !Number.isFinite(v)) ? "—" : Number(v).toFixed(precision);
const ENERGY_UNIT_FACTORS = { wh: 0.001, kwh: 1, mwh: 1000 };
const normalizeEnergyUnit = (unit) => String(unit || "").trim().toLowerCase().replace(/\s+/g, "");
const finiteNumber = (value) => {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const parseScaleOverride = (value) => {
  const number = finiteNumber(value);
  return number > 0 ? number : null;
};

const PERIODS = [
  { key: "day", label: "24h", days: 1, group: "hour" },
  { key: "week", days: 7, group: "day" },
  { key: "month", daysCfg: "month_days", group: "day" },
  { key: "year", daysCfg: "year_days", group: "day" },
];

const periodDays = (config, period) => period.days ?? config[period.daysCfg];
const periodLabel = (config, period) =>
  `${period.key === "year" ? "SCOP" : "COP"} ${period.label ?? `${periodDays(config, period)}d`}`;

const sumChangeFromStats = (points) => {
  if (!Array.isArray(points) || points.length === 0) return null;
  let total = 0;
  let hasChange = false;
  for (const point of points) {
    const change = finiteNumber(point?.change);
    if (change == null) continue;
    total += change;
    hasChange = true;
  }
  if (hasChange) return finiteNumber(total);
  const first = points[0];
  const last = points.at(-1);
  const start = finiteNumber(first?.sum) ?? finiteNumber(first?.state);
  const end = finiteNumber(last?.sum) ?? finiteNumber(last?.state);
  return points.length > 1 && start != null && end != null ? finiteNumber(end - start) : null;
};

const DEFAULT_CONFIG = {
  title: "Tepelné čerpadlo – COP/SCOP", language: "auto",
  mode: "single", precision: 2, refresh_minutes: 60, month_days: 30, year_days: 365, show_classes: true, colorize_table_classes: true, class_mode: "custom",
  custom_class_thresholds: { ...DEFAULT_THRESHOLDS_CUSTOM }, class_colors: { ...DEFAULT_CLASS_COLORS }, class_labels: { ...DEFAULT_CLASS_LABELS },
  categories: [
    { key: "dhw", name: "TUV", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null },
    { key: "heating", name: "Topení", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null },
    { key: "cooling", name: "Chlazení", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null },
    { key: "total", name: "Celkem", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_entity2: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null, aux2_scale: null },
  ],
};

const boundedInteger = (value, fallback, min, max) => {
  const number = finiteNumber(value);
  return number == null ? fallback : Math.min(max, Math.max(min, Math.trunc(number)));
};

function normalizeConfig(config = {}) {
  const options = config ?? {};
  const defaults = DEFAULT_CONFIG;
  return {
    ...defaults, ...options,
    precision: boundedInteger(options.precision, defaults.precision, 0, 4),
    refresh_minutes: boundedInteger(options.refresh_minutes, defaults.refresh_minutes, 5, 240),
    month_days: boundedInteger(options.month_days, defaults.month_days, 1, 3660),
    year_days: boundedInteger(options.year_days, defaults.year_days, 1, 3660),
    custom_class_thresholds: { ...defaults.custom_class_thresholds, ...options.custom_class_thresholds },
    class_colors: { ...defaults.class_colors, ...options.class_colors },
    class_labels: { ...defaults.class_labels, ...options.class_labels },
    categories: (Array.isArray(options.categories) ? options.categories : defaults.categories)
      .map((category, index) => {
        if (!category || typeof category !== "object") return null;
        const matching = defaults.categories.find(({ key }) => key === category.key);
        const fallback = defaults.categories[index];
        return { enabled: true, key: fallback?.key ?? `category_${index + 1}`, ...matching, ...category,
          name: category.name ?? matching?.name ?? category.key ?? fallback?.name ?? `Category ${index + 1}` };
      }).filter(Boolean),
  };
}

const pendingStatistics = new WeakMap();
const DAY_MS = 86400000;
const FIRST_RETRY_MS = 5000;
const MAX_RETRY_MS = 300000;

function requestStatistics(hass, request) {
  const connection = hass.connection;
  const account = hass.user?.id;
  if (!connection || !account) return hass.callWS(request);

  let pending = pendingStatistics.get(connection);
  if (!pending) pendingStatistics.set(connection, pending = new Map());
  const key = JSON.stringify([account, request]);
  if (!pending.has(key)) {
    const result = Promise.resolve().then(() => hass.callWS(request))
      .finally(() => pending.delete(key));
    pending.set(key, result);
  }
  return pending.get(key);
}

// -------------------- CARD --------------------
class CopScopCard extends LitElement {
  static get properties() {
    return { hass: { noAccessor: true }, _config: { state: true }, _data: { state: true }, _error: { state: true }, _warnings: { state: true }, _loading: { state: true }, _selectedKey: { state: true } };
  }

  static getConfigElement() { return document.createElement("cop-scop-card-editor"); }
  static getStubConfig() { return normalizeConfig(); }

  static styles = css`
    :host { display: block; color: var(--primary-text-color); }
    ha-card { overflow: hidden; }
    .card { padding: 16px; }
    .header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
    .title { font-size: 1.1rem; font-weight: 700; line-height: 1.2; }
    .muted { opacity: 0.72; }
    .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
    select { background: var(--card-background-color, var(--ha-card-background, #1c1c1c)); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 10px; padding: 8px 10px; font-size: 0.95rem; outline: none; }
    .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    @media (max-width: 800px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .tile { border: 1px solid var(--divider-color); border-radius: 14px; padding: 12px; background: rgba(255,255,255,0.02); min-height: 92px; display: flex; flex-direction: column; gap: 6px; }
    .tileTop { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .tileLabel { font-size: 0.9rem; opacity: 0.85; }
    .value { font-size: 1.7rem; font-weight: 800; letter-spacing: 0.2px; line-height: 1.1; }
    .meta { margin-top: 2px; display: grid; gap: 4px; font-size: 0.82rem; opacity: 0.78; }
    .metaRow{ display:flex; justify-content: space-between; gap: 10px; }
    .badge { border: 1px solid rgba(255,255,255,0.16); border-radius: 999px; padding: 2px 10px; font-size: 0.78rem; font-weight: 700; white-space: nowrap; color: rgba(0,0,0,0.85); }
    .err { border-radius: 12px; padding: 10px 12px; margin-top: 10px; border: 1px solid var(--divider-color); background: rgba(255,255,255,0.02); color: var(--error-color); font-size: 0.92rem; }
    .tableWrap{ width: 100%; overflow: hidden; }
    .table { width: 100%; border-collapse: collapse; font-size: 0.92rem; table-layout: fixed; }
    .table th, .table td { border-bottom: 1px solid var(--divider-color); padding: 12px 8px; vertical-align: middle; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .table th { font-weight: 700; opacity: 0.92; text-align: left; }
    .colCat { width: 140px; }
    .colPeriodHeader { text-align: center !important; }
    .colVal { text-align: right; }
    .colCls { text-align: left; width: 92px; }
    .cellVal{ font-variant-numeric: tabular-nums; display: inline-block; min-width: 4.8ch; }
    .badgeCell{ display: inline-flex; justify-content: flex-start; width: 100%; }
    /* Mobile grid */
    .mCats { display: grid; gap: 12px; }
    .mCat { border-top: 1px solid rgba(255,255,255,0.08); padding-top: 10px; }
    .mCat:first-child { border-top: none; padding-top: 0; }
    .mCatTitle { font-weight: 800; margin: 2px 0 8px 2px; opacity: 0.95; }
    .mGrid{ display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
    .mTile{ border: 1px solid var(--divider-color); border-radius: 14px; background: rgba(255,255,255,0.02); padding: 10px 10px; display: grid; gap: 8px; }
    .mTileTop{ display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .mTileLabel{ font-weight: 700; opacity: 0.8; }
    .mTileVal{ font-size: 1.25rem; font-weight: 900; font-variant-numeric: tabular-nums; }
  `;

  constructor() {
    super();
    this._config = null;
    this._data = null;
    this._error = null;
    this._warnings = [];
    this._loading = false;
    this._generation = 0;
    this._retryMs = FIRST_RETRY_MS;
  }

  get hass() { return this._hass; }

  set hass(current) {
    const previous = this._hass;
    const sessionChanged = Boolean(previous) !== Boolean(current) ||
      previous?.connection !== current?.connection || previous?.user?.id !== current?.user?.id;
    const wasOffline = previous?.connected === false;
    this._hass = current;
    if (sessionChanged) this._resetStatistics();
    if (sessionChanged || wasOffline !== (current?.connected === false)) {
      this._scheduleRefresh(0);
    }
    if (normLang(previous, this._config) !== normLang(current, this._config)) this.requestUpdate();
  }

  setConfig(config) {
    this._config = normalizeConfig(config);
    this._thresholds = classThresholds(this._config);
    if (!this._getEnabledCategories().some(({ key }) => key === this._selectedKey)) {
      this._selectedKey = this._getEnabledCategories()[0]?.key;
    }
    this._resetStatistics();
    this._scheduleRefresh(0);
  }

  connectedCallback() {
    super.connectedCallback();
    this._scheduleRefresh(0);
  }

  disconnectedCallback() {
    this._resetStatistics();
    super.disconnectedCallback();
  }

  _resetStatistics() {
    clearTimeout(this._refreshTimer);
    this._generation++;
    this._loading = false;
    this._retryMs = FIRST_RETRY_MS;
    this._data = null;
    this._error = null;
    this._warnings = [];
  }

  _scheduleRefresh(delay) {
    clearTimeout(this._refreshTimer);
    if (!this.isConnected || !this._config || !this.hass || this.hass.connected === false) return;
    this._refreshTimer = setTimeout(() => this._fetchStatistics(), delay);
  }

  _getEnabledCategories() { return (this._config?.categories || []).filter((c) => c && c.enabled); }
  _getAllEntityIds() {
    const ids = new Set();
    for (const c of this._getEnabledCategories()) { [c.produced_entity, c.consumed_entity, c.aux_entity, c.aux_entity2].forEach(id => id && ids.add(id)); }
    return [...ids];
  }

  _badge(cls, colorize = true) {
    if (!cls) return nothing;
    const label = this._config.class_labels[cls] || cls;
    const configured = this._config.class_colors[cls];
    const backgroundColor = colorize
      ? (typeof configured === "string" && CSS.supports("color", configured) ? configured : (DEFAULT_CLASS_COLORS[cls] ?? "#64dd17"))
      : "rgba(255,255,255,0.08)";
    const styles = {
      backgroundColor,
      color: colorize ? "rgba(0,0,0,0.85)" : "var(--primary-text-color)",
      borderColor: colorize ? "transparent" : "rgba(255,255,255,0.16)",
    };
    return html`<span class="badge" style=${styleMap(styles)}>${label}</span>`;
  }

  _getEntityScaleMeta(entityId, override) {
    const factor = parseScaleOverride(override);
    if (factor != null) return { factor };

    const unit = this.hass.states?.[entityId]?.attributes?.unit_of_measurement;
    const normalized = normalizeEnergyUnit(unit);
    if (Object.hasOwn(ENERGY_UNIT_FACTORS, normalized)) return { factor: ENERGY_UNIT_FACTORS[normalized] };
    return { factor: 1, unsupported: Boolean(entityId && unit) };
  }

  async _fetchStatistics() {
    if (!this.isConnected || !this.hass || this.hass.connected === false || this._loading) return;
    const config = this._config;
    const generation = this._generation;
    const ids = this._getAllEntityIds().sort();
    if (ids.length === 0) {
      this._error = "missing_cfg";
      return;
    }

    this._loading = true;
    let delay = config.refresh_minutes * 60000;
    try {
      // Share identical windows when cards refresh together. Recorder aggregates by bucket.
      const now = Math.floor(Date.now() / 1000) * 1000;
      const endTime = new Date(now).toISOString();
      const changes = {};
      for (const period of PERIODS) {
        const response = await requestStatistics(this.hass, {
          type: "recorder/statistics_during_period",
          start_time: new Date(now - periodDays(config, period) * DAY_MS).toISOString(),
          end_time: endTime,
          statistic_ids: ids,
          period: period.group,
          types: ["change", "sum", "state"],
        });
        if (generation !== this._generation || !this.isConnected || this.hass.connected === false) return;
        changes[period.key] = new Map(ids.map(id => [id, sumChangeFromStats(response?.[id])]));
      }

      const categories = Object.create(null);
      const unsupportedUnits = new Set();
      const missingStats = new Set();
      for (const category of this._getEnabledCategories()) {
        const { key, name, produced_entity: producedId, consumed_entity: consumedId,
          aux_entity: aux1Id, aux_entity2: aux2Id } = category;
        const entities = [
          [producedId, category.produced_scale], [consumedId, category.consumed_scale],
          [aux1Id, category.aux_scale], [aux2Id, category.aux2_scale],
        ].map(([id, override]) => {
          const meta = this._getEntityScaleMeta(id, override);
          if (meta.unsupported) unsupportedUnits.add(id);
          return { id, ...meta };
        });
        const periods = {};
        for (const period of PERIODS) {
          const [prod, consMain, aux1, aux2] = entities.map(({ id, factor }) => {
            if (!id) return null;
            const value = changes[period.key].get(id);
            const kwh = value == null ? null : finiteNumber(value * factor);
            if (kwh == null) missingStats.add(id);
            return kwh;
          });
          const auxComplete = (!aux1Id || aux1 != null) && (!aux2Id || aux2 != null);
          const auxTotal = auxComplete ? (aux1 ?? 0) + (aux2 ?? 0) : null;
          const produced = category.add_aux_heat === true
            ? (prod != null && auxTotal != null ? prod + auxTotal : null) : prod;
          const consumed = category.aux_included ? consMain
            : (consMain != null && auxTotal != null ? consMain + auxTotal : null);
          periods[period.key] = {
            produced_kwh: produced,
            consumed_kwh: consMain,
            aux1_kwh: aux1,
            aux2_kwh: aux2,
            aux_total_kwh: aux1Id || aux2Id ? auxTotal : null,
            consumed_total_kwh: consumed,
            ratio: produced != null && consumed > 0 ? finiteNumber(produced / consumed) : null,
            unit: "kWh",
          };
        }
        categories[key] = { key, name, periods };
      }
      this._data = { categories };
      this._warnings = [["unit_warning", unsupportedUnits], ["stats_warn", missingStats]]
        .filter(([, ids]) => ids.size);
      this._error = null;
      this._retryMs = FIRST_RETRY_MS;
    } catch (error) {
      if (generation !== this._generation) return;
      this._error = error?.message || String(error);
      delay = this._retryMs;
      this._retryMs = Math.min(delay * 2, MAX_RETRY_MS);
    } finally {
      if (generation === this._generation) {
        this._loading = false;
        this._scheduleRefresh(delay);
      }
    }
  }

  _renderTilesForCategory(cat) {
    const prec = this._config.precision;
    
    return html`
      <div class="grid">
        ${PERIODS.map((p) => {
          const m = cat?.periods?.[p.key] || {};
          return html`
            <div class="tile">
              <div class="tileTop"><div class="tileLabel">${periodLabel(this._config, p)}</div>${this._badge(pickClass(m.ratio, this._thresholds))}</div>
              <div class="value">${formatNum(m.ratio, prec)}</div>
              <div class="meta">
                <div class="metaRow"><div>${t(this.hass, "produced", this._config)}:</div><div class="muted">${formatNum(m.produced_kwh, 2)} ${m.unit || "kWh"}</div></div>
                <div class="metaRow"><div>${t(this.hass, "consumed", this._config)}:</div><div class="muted">${formatNum(m.consumed_kwh, 2)} ${m.unit || "kWh"}</div></div>
                ${m.aux1_kwh != null || m.aux2_kwh != null ? html`
                  ${cat.key === "total" ? html`
                    <div class="metaRow"><div>${t(this.hass, "aux_from", this._config)} (Top):</div><div class="muted">${formatNum(m.aux1_kwh, 2)} ${m.unit || "kWh"}</div></div>
                    <div class="metaRow"><div>${t(this.hass, "aux_from", this._config)} (TUV):</div><div class="muted">${formatNum(m.aux2_kwh, 2)} ${m.unit || "kWh"}</div></div>
                  ` : html`<div class="metaRow"><div>${t(this.hass, "aux_from", this._config)}:</div><div class="muted">${formatNum(m.aux_total_kwh, 2)} ${m.unit || "kWh"}</div></div>`}
                  <div class="metaRow"><div>${t(this.hass, "total_consumed", this._config)}:</div><div class="muted">${formatNum(m.consumed_total_kwh, 2)} ${m.unit || "kWh"}</div></div>
                ` : nothing}
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }

  render() {
    if (!this._config) return nothing;
    const enabled = this._getEnabledCategories();
    const cat = (this._config.mode === "single") ? (this._data?.categories?.[this._selectedKey] || this._data?.categories?.[enabled?.[0]?.key]) : null;

    return html`
      <ha-card>
        <div class="card">
          <div class="header"><div class="title">${this._config.title}</div><div class="muted">${this._loading ? t(this.hass, "loading", this._config) : ""}</div></div>
          ${(this._config.mode === "single" && enabled.length > 1) ? html`<div class="row"><div>${t(this.hass, "category", this._config)}:</div><select @change=${(e) => this._selectedKey = e.target.value} .value=${this._selectedKey}>${enabled.map(c => html`<option value=${c.key}>${c.name}</option>`)}</select></div>` : nothing}
          ${this._config.mode === "single" ? (cat ? this._renderTilesForCategory(cat) : nothing) : html`
            <div class="tableWrap">
              <table class="table">
                <thead><tr><th class="colCat">${t(this.hass, "category", this._config)}</th>${PERIODS.map(p => html`<th class="colPeriodHeader" colspan="2">${periodLabel(this._config, p)}</th>`)}</tr></thead>
                <tbody>${enabled.map(c => { const m = this._data?.categories?.[c.key]; return html`<tr><td>${c.name}</td>${PERIODS.map(p => html`<td class="colVal"><span class="cellVal">${formatNum(m?.periods?.[p.key]?.ratio, this._config.precision)}</span></td><td class="colCls"><span class="badgeCell">${this._badge(pickClass(m?.periods?.[p.key]?.ratio, this._thresholds), !!this._config.colorize_table_classes)}</span></td>`)}</tr>`; })}</tbody>
              </table>
            </div>
          `}
          ${this._warnings.map(([message, ids]) => html`<div class="err">${t(this.hass, message, this._config)} ${[...ids].join(", ")}</div>`)}
          ${this._error ? html`<div class="err">${this._error === "missing_cfg" ? t(this.hass, "missing_cfg", this._config) : this._error}</div>` : nothing}
        </div>
      </ha-card>
    `;
  }
}
customElements.define("cop-scop-card", CopScopCard);

// -------------------- EDITOR --------------------
class CopScopCardEditor extends LitElement {
  static get properties() { return { hass: {}, _config: { state: true } }; }
  static styles = css`
    :host { display:block; padding: 8px 0; }
    .wrap { display: grid; gap: 12px; }
    .box { border: 1px solid var(--divider-color); border-radius: 14px; padding: 12px; background: rgba(255,255,255,0.02); }
    .head { font-weight: 800; margin-bottom: 10px; opacity: 0.95; }
    .grid3 { display:grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
    .hr { height:1px; background: var(--divider-color); opacity:0.6; margin: 10px 0; }
    .catBox { padding-top: 8px; }
    .rowLine { display:flex; align-items:center; gap: 10px; }
    .badgePreview{ width: 100%; display:flex; justify-content:flex-end; align-items:center; gap: 10px; }
  `;

  setConfig(config) { this._config = normalizeConfig(config); }

  _setThreshold(cls, val) { const cfg = { ...this._config, custom_class_thresholds: { ...this._config.custom_class_thresholds, [cls]: clampNumber(val, 0) } }; fireEvent(this, "config-changed", { config: cfg }); }
  _setCategory(idx, patch) { const cats = [...this._config.categories]; cats[idx] = { ...cats[idx], ...patch }; fireEvent(this, "config-changed", { config: { ...this._config, categories: cats } }); }

  render() {
    if (!this.hass || !this._config) return nothing;
    const classKeys = ["A+++","A++","A+","A","B","C","D","E","F","G"];
    return html`
      <div class="wrap">
        <div class="box">
          <div class="head">${t(this.hass, "display", this._config)}</div>
          <ha-form .hass=${this.hass} .data=${this._config} .schema=${[
            { name: "title", selector: { text: {} } },
            { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: t(this.hass, "lang_auto", this._config) }, { value: "cs", label: t(this.hass, "lang_cs", this._config) }, { value: "en", label: t(this.hass, "lang_en", this._config) }] } } },
            { name: "mode", selector: { select: { mode: "dropdown", options: [{ value: "single", label: t(this.hass, "mode_single", this._config) }, { value: "table", label: t(this.hass, "mode_table", this._config) }] } } },
            { name: "precision", selector: { number: { min: 0, max: 4, step: 1, mode: "box" } } },
            { name: "refresh_minutes", selector: { number: { min: 5, max: 240, step: 5, mode: "box" } } },
            { name: "show_classes", selector: { boolean: {} } },
            { name: "colorize_table_classes", selector: { boolean: {} } },
            { name: "class_mode", selector: { select: { mode: "dropdown", options: [{ value: "none", label: t(this.hass, "class_none", this._config) }, { value: "custom", label: t(this.hass, "class_custom", this._config) }, { value: "eu_space_heating", label: t(this.hass, "class_eu", this._config) }, { value: "eu_space_heating_lowtemp", label: t(this.hass, "class_eu_lt", this._config) }] } } },
          ]} @value-changed=${(e) => fireEvent(this, "config-changed", { config: { ...this._config, ...e.detail.value } })}></ha-form>
        </div>
        ${(this._config.show_classes && this._config.class_mode === "custom") ? html`<div class="box"><div class="head">${t(this.hass, "thresholds", this._config)}</div><div class="grid3">${classKeys.map(k => html`<ha-number-input .label=${k} .value=${this._config.custom_class_thresholds[k]} .min=${0} .max=${20} .step=${0.01} @value-changed=${(e) => this._setThreshold(k, e.detail.value)}></ha-number-input>`)}</div></div>` : nothing}
        <div class="box">
          <div class="head">${t(this.hass, "category", this._config)}</div>
          ${(this._config.categories || []).map((c, idx) => html`
            <div class="catBox">
              <b>${c.key.toUpperCase()}</b>
              <ha-form .hass=${this.hass} .data=${c} .schema=${[
                { name: "name", label: t(this.hass, "name", this._config), selector: { text: {} } },
                { name: "enabled", label: t(this.hass, "enabled", this._config), selector: { boolean: {} } },
                { name: "produced_entity", label: t(this.hass, "produced_entity", this._config), selector: { entity: {} } },
                { name: "consumed_entity", label: t(this.hass, "consumed_entity", this._config), selector: { entity: {} } },
                { name: "produced_scale", label: t(this.hass, "produced_scale", this._config), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } },
                { name: "consumed_scale", label: t(this.hass, "consumed_scale", this._config), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } },
                { name: "aux_entity", label: t(this.hass, "add_aux", this._config), selector: { entity: {} } },
                { name: "aux_scale", label: t(this.hass, "aux_scale", this._config), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } },
                ...(c.key === "total" ? [{ name: "aux_entity2", label: t(this.hass, "add_aux2", this._config), selector: { entity: {} } }] : []),
                ...(c.key === "total" ? [{ name: "aux2_scale", label: t(this.hass, "aux2_scale", this._config), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } }] : []),
                { name: "aux_included", label: t(this.hass, "aux_included", this._config), selector: { boolean: {} } },
                { name: "add_aux_heat", label: t(this.hass, "add_aux_heat", this._config), selector: { boolean: {} } },
              ]} @value-changed=${(e) => this._setCategory(idx, e.detail.value)}></ha-form>
              <div class="hr"></div>
            </div>
          `)}
        </div>
      </div>
    `;
  }
}
customElements.define("cop-scop-card-editor", CopScopCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({ type: "cop-scop-card", name: "COP/SCOP Card", description: "COP/SCOP statistics with configurable periods and auxiliary heater settings.", preview: true });
