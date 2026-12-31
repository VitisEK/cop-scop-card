// SPDX-License-Identifier: GPL-3.0-only
// /config/www/cop-scop-card.js
// COP/SCOP Card – LTS stats + GUI editor + aux heater + responsive table

/* eslint-disable no-console */

const CSC_VERSION = "1.7.0";

import { LANGUAGES, normLang, localize } from "./localize.js";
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

const numberFormatter = lang => (v, precision) => (v == null || !Number.isFinite(v)) ? "—" : v.toLocaleString(lang, { minimumFractionDigits: precision, maximumFractionDigits: precision, useGrouping: false });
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
  { key: "day", days: 1, group: "hour" },
  { key: "week", days: 7, group: "day" },
  { key: "month", daysCfg: "month_days", group: "day" },
  { key: "year", daysCfg: "year_days", group: "day" },
];

const periodDays = (config, period) => period.days ?? config[period.daysCfg];
const periodLabel = (config, period, lang) => {
  const hours = period.key === "day";
  const duration = new Intl.NumberFormat(lang, {
    style: "unit", unit: hours ? "hour" : "day", unitDisplay: "narrow"
  }).format(hours ? 24 : periodDays(config, period));
  return (period.key === "year" ? "SCOP " : "COP ") + duration;
};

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
  language: "auto",
  mode: "single", precision: 2, refresh_minutes: 60, month_days: 30, year_days: 365, show_classes: true, colorize_table_classes: true, class_mode: "custom",
  custom_class_thresholds: { ...DEFAULT_THRESHOLDS_CUSTOM }, class_colors: { ...DEFAULT_CLASS_COLORS }, class_labels: { ...DEFAULT_CLASS_LABELS },
  categories: [
    { key: "dhw", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null },
    { key: "heating", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null },
    { key: "cooling", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null },
    { key: "total", enabled: true, produced_entity: "", consumed_entity: "", aux_entity: "", aux_entity2: "", aux_included: false, produced_scale: null, consumed_scale: null, aux_scale: null, aux2_scale: null },
  ],
};

// Only translate built-in categories. Keep user-defined keys and names intact.
const categoryName = (c, tr) => {
  if (c.name != null) return c.name;
  if (DEFAULT_CONFIG.categories.some(item => item.key === c.key)) return tr(c.key);
  return c.key;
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
        return { enabled: true, key: fallback?.key ?? `category_${index + 1}`, ...matching, ...category };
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
    .card { container: cop-scop / inline-size; overflow-wrap: anywhere; padding: 12px clamp(8px, 2.4%, 12px); }
    .header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
    .title { margin: 0; font-size: 1.1rem; font-weight: 700; line-height: 1.2; }
    .muted { opacity: 0.72; }
    .categoryPicker { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; max-inline-size: 240px; margin-block-end: 12px; }
    select { background: var(--card-background-color, var(--ha-card-background, #1c1c1c)); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 10px; padding: 8px 10px; font-size: 1rem; min-block-size: 44px; min-inline-size: 0; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
    .tile { border: 1px solid var(--divider-color); border-radius: 10px; padding: 9px; background: var(--secondary-background-color, transparent); }
    .tileLabel { font-size: 0.9rem; color: var(--secondary-text-color, var(--primary-text-color)); }
    .reading { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
    .value { font-size: 1.5rem; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.25; }
    .meta { margin: 7px 0 0; padding-block-start: 6px; border-block-start: 1px solid var(--divider-color); display: grid; gap: 4px; font-size: 0.82rem; }
    .metaRow { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; }
    .metaRow dt { color: var(--secondary-text-color, var(--primary-text-color)); }
    .metaRow dd { margin: 0; font-variant-numeric: tabular-nums; }
    .badge { box-sizing: border-box; max-inline-size: 100%; border: 1px solid; border-radius: 999px; padding: 1px 6px; font-size: 0.78rem; font-weight: 700; }
    .err { border-radius: 12px; padding: 10px 12px; margin-top: 10px; border: 1px solid var(--divider-color); background: rgba(255,255,255,0.02); color: var(--error-color); font-size: 0.92rem; }
    .tableWrap { inline-size: 100%; overflow-x: auto; }
    .table { inline-size: 100%; min-inline-size: 650px; border-collapse: collapse; font-size: 0.92rem; table-layout: fixed; }
    .table th, .table td { border-block-end: 1px solid var(--divider-color); padding: 10px 6px; vertical-align: middle; text-align: start; }
    .table .value { font-size: 1rem; }
    .compactComparison { display: none; }
    .categoryGroup + .categoryGroup { border-block-start: 1px solid var(--divider-color); margin-block-start: 12px; padding-block-start: 12px; }
    .categoryTitle { font-size: 1rem; font-weight: 700; margin: 0 0 7px; }
    @container cop-scop (width < 650px) {
      .compactComparison { display: block; }
      .tableWrap { display: none; }
    }
    @container cop-scop (min-width: 320px) {
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container cop-scop (min-width: 650px) {
      .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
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
    } catch {
      if (generation !== this._generation) return;
      this._error = "fetch_error";
      delay = this._retryMs;
      this._retryMs = Math.min(delay * 2, MAX_RETRY_MS);
    } finally {
      if (generation === this._generation) {
        this._loading = false;
        this._scheduleRefresh(delay);
      }
    }
  }

  _renderReading(ratio, formatNum, colorize) {
    return html`
      <div class="reading">
        <strong class="value">${formatNum(ratio, this._config.precision)}</strong>
        ${this._badge(pickClass(ratio, this._thresholds), colorize)}
      </div>
    `;
  }

  _renderEnergy(m, key, formatNum, tr) {
    const row = (label, value) => html`
      <div class="metaRow"><dt>${label}</dt><dd>${formatNum(value, 2)}&nbsp;${m.unit || "kWh"}</dd></div>
    `;
    return html`
      <dl class="meta">
        ${row(tr("produced_entity"), m.produced_kwh)}
        ${row(tr("consumed_entity"), m.consumed_kwh)}
        ${m.aux1_kwh != null || m.aux2_kwh != null ? html`
          ${key === "total" ? html`
            ${row(`${tr("aux_entity")} (${tr("heating")})`, m.aux1_kwh)}
            ${row(`${tr("aux_entity")} (${tr("dhw")})`, m.aux2_kwh)}
          ` : row(tr("aux_entity"), m.aux_total_kwh)}
          ${row(tr("total_consumed"), m.consumed_total_kwh)}
        ` : nothing}
      </dl>
    `;
  }

  _renderTiles(category, periods, formatNum, tr, detailed) {
    return html`
      <div class="grid">
        ${periods.map(({ key, label }) => {
          const m = category?.periods?.[key] || {};
          return html`
            <div class="tile">
              <div class="tileLabel">${label}</div>
              ${this._renderReading(m.ratio, formatNum, detailed || Boolean(this._config.colorize_table_classes))}
              ${detailed ? this._renderEnergy(m, category.key, formatNum, tr) : nothing}
            </div>
          `;
        })}
      </div>
    `;
  }

  _renderComparison(categories, periods, formatNum, tr) {
    return html`
      <div class="compactComparison">
        ${categories.map(({ key, name }) => html`
          <section class="categoryGroup">
            <h3 class="categoryTitle">${name}</h3>
            ${this._renderTiles(this._data?.categories?.[key], periods, formatNum, tr, false)}
          </section>
        `)}
      </div>
      <div class="tableWrap">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">${tr("category")}</th>
              ${periods.map(({ label }) => html`<th scope="col">${label}</th>`)}
            </tr>
          </thead>
          <tbody>
            ${categories.map(({ key, name }) => html`
              <tr>
                <th scope="row">${name}</th>
                ${periods.map(period => html`
                  <td>${this._renderReading(
                    this._data?.categories?.[key]?.periods?.[period.key]?.ratio,
                    formatNum,
                    Boolean(this._config.colorize_table_classes)
                  )}</td>
                `)}
              </tr>
            `)}
          </tbody>
        </table>
      </div>
    `;
  }

  render() {
    if (!this._config) return nothing;
    const lang = normLang(this.hass, this._config);
    const formatNum = numberFormatter(lang);
    const tr = localize(this.hass, this._config);
    const categories = this._getEnabledCategories().map(c => ({ key: c.key, name: categoryName(c, tr) }));
    const periods = PERIODS.map(p => ({ key: p.key, label: periodLabel(this._config, p, lang) }));
    const single = this._config.mode === "single";
    const cat = this._data?.categories?.[this._selectedKey] || this._data?.categories?.[categories[0]?.key];

    return html`
      <ha-card lang=${lang}>
        <div class="card">
          <div class="header"><h2 class="title">${this._config.title ?? tr("pump") + " – COP/SCOP"}</h2><div class="muted">${this._loading ? tr("loading") : ""}</div></div>
          ${single && categories.length > 1 ? html`
            <label class="categoryPicker">
              <span>${tr("category")}</span>
              <select @change=${(e) => this._selectedKey = e.target.value} .value=${this._selectedKey}>
                ${categories.map(({ key, name }) => html`<option value=${key}>${name}</option>`)}
              </select>
            </label>
          ` : nothing}
          ${single
            ? (cat ? this._renderTiles(cat, periods, formatNum, tr, true) : nothing)
            : this._renderComparison(categories, periods, formatNum, tr)}
          ${this._warnings.map(([message, ids]) => html`<div role="status" class="err">${tr(message)} ${[...ids].join(", ")}</div>`)}
          ${this._error ? html`<div role="status" class="err">${tr(this._error)}</div>` : nothing}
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
    const tr = localize(this.hass, this._config);
    const names = new Intl.DisplayNames([normLang(this.hass, this._config)], { type: "language" });
    const languages = LANGUAGES.map(value => ({ value, label: names.of(value) }));
    const fieldLabel = field => field.label ?? tr(field.name);
    const classKeys = ["A+++","A++","A+","A","B","C","D","E","F","G"];
    return html`
      <div class="wrap">
        <div class="box">
          <div class="head">${tr("display")}</div>
          <ha-form .computeLabel=${fieldLabel} .hass=${this.hass} .data=${this._config} .schema=${[
            { name: "title", selector: { text: {} } },
            { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: tr("lang_auto") }, ...languages] } } },
            { name: "mode", selector: { select: { mode: "dropdown", options: [{ value: "single", label: tr("mode_single") }, { value: "table", label: tr("mode_table") }] } } },
            { name: "precision", selector: { number: { min: 0, max: 4, step: 1, mode: "box" } } },
            { name: "refresh_minutes", selector: { number: { min: 5, max: 240, step: 5, mode: "box" } } },
            { name: "show_classes", selector: { boolean: {} } },
            { name: "colorize_table_classes", selector: { boolean: {} } },
            { name: "class_mode", selector: { select: { mode: "dropdown", options: [{ value: "none", label: tr("class_none") }, { value: "custom", label: tr("class_custom") }, { value: "eu_space_heating", label: tr("class_eu") }, { value: "eu_space_heating_lowtemp", label: tr("class_eu_lt") }] } } },
          ]} @value-changed=${(e) => fireEvent(this, "config-changed", { config: { ...this._config, ...e.detail.value } })}></ha-form>
        </div>
        ${(this._config.show_classes && this._config.class_mode === "custom") ? html`<div class="box"><div class="head">${tr("thresholds")}</div><div class="grid3">${classKeys.map(k => html`<ha-number-input .label=${k} .value=${this._config.custom_class_thresholds[k]} .min=${0} .max=${20} .step=${0.01} @value-changed=${(e) => this._setThreshold(k, e.detail.value)}></ha-number-input>`)}</div></div>` : nothing}
        <div class="box">
          <div class="head">${tr("category")}</div>
          ${(this._config.categories || []).map((c, idx) => html`
            <div class="catBox">
              <b>${categoryName(c, tr)}</b>
              <ha-form .computeLabel=${fieldLabel} .hass=${this.hass} .data=${c} .schema=${[
                { name: "name", label: tr("name"), selector: { text: {} } },
                { name: "enabled", label: tr("enabled"), selector: { boolean: {} } },
                { name: "produced_entity", label: tr("produced_entity"), selector: { entity: {} } },
                { name: "consumed_entity", label: tr("consumed_entity"), selector: { entity: {} } },
                { name: "produced_scale", label: tr("produced_entity") + " – " + tr("scale"), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } },
                { name: "consumed_scale", label: tr("consumed_entity") + " – " + tr("scale"), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } },
                { name: "aux_entity", label: tr("aux_entity"), selector: { entity: {} } },
                { name: "aux_scale", label: tr("aux_entity") + " – " + tr("scale"), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } },
                ...(c.key === "total" ? [{ name: "aux_entity2", label: tr("aux_entity") + " 2", selector: { entity: {} } }] : []),
                ...(c.key === "total" ? [{ name: "aux2_scale", label: tr("aux_entity") + " 2" + " – " + tr("scale"), selector: { number: { min: 0.000001, max: 1000000, step: 0.000001, mode: "box" } } }] : []),
                { name: "aux_included", label: tr("aux_included"), selector: { boolean: {} } },
                { name: "add_aux_heat", label: tr("add_aux_heat"), selector: { boolean: {} } },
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
const pickerText = key => localize(globalThis.document?.querySelector?.("home-assistant")?.hass)(key);
window.customCards.push({
  type: "cop-scop-card",
  get name() { return pickerText("pump") + " – COP/SCOP"; },
  get description() { return pickerText("description"); },
  preview: true
});
