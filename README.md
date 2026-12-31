# COP/SCOP Card

[![](https://img.shields.io/github/release/VitisEK/cop-scop-card/all.svg?style=for-the-badge)](https://github.com/VitisEK/cop-scop-card/releases)
[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg?style=for-the-badge)](https://github.com/hacs/integration)
[![](https://img.shields.io/github/license/VitisEK/cop-scop-card?style=for-the-badge)](LICENSE)
[![](https://img.shields.io/badge/MAINTAINER-%40VitisEK-red?style=for-the-badge)](https://github.com/VitisEK)
[![](https://img.shields.io/badge/GitHub%20Sponsors-SUPPORT-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/VitisEK)
[![](https://img.shields.io/badge/COMMUNITY-FORUM-success?style=for-the-badge)](https://community.home-assistant.io)

A custom Lovelace card for Home Assistant that calculates and displays **COP** (Coefficient of Performance) and **SCOP** (Seasonal Coefficient of Performance) for heat pumps.

It uses Home Assistant's **Long-Term Statistics** to calculate efficiency over different periods (24h, 7 days, Month, Year) and supports auxiliary heaters, energy classes, and multiple categories (Heating, Cooling, DHW).

## Table preview
![Example](./img/screenshot_1.png)

## Detail preview
![Example](./img/screenshot_2.png)

## Features

*   **Real-time Calculation**: Calculates COP/SCOP dynamically from produced heat and consumed energy entities.
*   **Automatic Unit Normalization**: Auto-detects `Wh`, `kWh`, and `MWh` and converts everything internally to `kWh`.
*   **Multiple Periods**: Displays statistics for 24h, 7 days, Month (configurable days), and Year (configurable days).
*   **Auxiliary Heaters**: Supports adding auxiliary heater consumption (e.g., electric back-up) to the calculation. Can handle cases where the aux heater is already included in the main sensor or separate.
*   **Manual Scale Overrides**: Allows per-entity overrides when `unit_of_measurement` is missing or non-standard.
*   **Energy Classes**: Visualizes efficiency classes (A+++ to G) based on custom thresholds or EU standards (ETA_s).
*   **Two Modes**:
    *   **Single**: Detailed view with tiles for a specific category.
    *   **Table**: Overview of all categories (Heating, DHW, Cooling, Total) in a compact table.
*   **Visual Editor**: Fully configurable via the Lovelace UI editor.

## Languages

The card and visual editor follow Home Assistant’s language automatically (`language: auto`). Changes take effect without reloading. Select a language in the editor or set the YAML option, for example `language: pt-BR`, to override this behavior. Unsupported languages and missing translations fall back to English.

Supported languages are English (`en`), German (`de`), Dutch (`nl`), French (`fr`), Spanish (`es`), Italian (`it`), Polish (`pl`), Czech (`cs`), Swedish (`sv`), European Portuguese (`pt`), Brazilian Portuguese (`pt-BR`), Norwegian Bokmål (`nb`), Danish (`da`), Finnish (`fi`) and Slovak (`sk`).

Explicit titles, category names and class labels are preserved. Remove a saved `title` or category `name` to use the translated default, including defaults saved by older versions.

## Installation

### HACS (Recommended)

1.  Open **HACS** in Home Assistant.
2.  Open the three-dot menu in the upper right and select **Custom repositories**.
3.  Enter `https://github.com/VitisEK/cop-scop-card` and select **Dashboard** as the type (**Lovelace** in older HACS versions).
4.  Click **Add**, open **COP/SCOP Card** in HACS, and download it.
5.  Reload the Home Assistant page after installation.

### Manual Installation

1.  Download `cop-scop-card.js` from the Releases page.
2.  Upload the file to your Home Assistant `config/www/` directory.
3.  Add the resource in **Settings** -> **Dashboards** -> **Three dots** -> **Resources**:
    *   URL: `/local/cop-scop-card.js`
    *   Type: `JavaScript Module`

### Add the card to a dashboard

1.  Open the Home Assistant dashboard where you want to display the card, such as **Overview**.
2.  Select **Edit dashboard** (the pencil icon, or the three-dot menu on older versions).
3.  Select **Add card** in the desired view or section, search for **COP/SCOP**, and select it.
4.  Under **Category**, enable the categories you want and select the produced and consumed energy sensors for each. Both sensors need [long-term statistics](https://www.home-assistant.io/integrations/sensor/#state-class).
5.  Select **Save**, then **Done**.

If the card is missing from the picker, reload Home Assistant and check the dashboard resources under **Settings → Dashboards → ⋮ → Resources**. The Resources menu requires **Advanced mode** in your Home Assistant profile. With the resource loaded, you can also choose the **Manual** card and paste a YAML example below.

## Usage

### Basic (single category)

```yaml
type: custom:cop-scop-card
title: Heat Pump - COP/SCOP
mode: single
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced
    consumed_entity: sensor.hp_heat_consumed
```

### Table overview (multiple categories)

```yaml
type: custom:cop-scop-card
title: Heat Pump Overview
mode: table
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced
    consumed_entity: sensor.hp_heat_consumed
  - key: dhw
    name: Hot Water
    enabled: true
    produced_entity: sensor.hp_dhw_produced
    consumed_entity: sensor.hp_dhw_consumed
  - key: cooling
    name: Cooling
    enabled: false
    produced_entity: sensor.hp_cooling_produced
    consumed_entity: sensor.hp_cooling_consumed
  - key: total
    name: Total
    enabled: true
    produced_entity: sensor.hp_total_produced
    consumed_entity: sensor.hp_total_consumed
```

### With auxiliary heater (separate entity)

```yaml
type: custom:cop-scop-card
title: Heat Pump + Aux
mode: single
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced
    consumed_entity: sensor.hp_heat_consumed
    aux_entity: sensor.aux_heater_energy
    aux_included: false
```

### Total with two aux entities

```yaml
type: custom:cop-scop-card
title: Total Including Aux
mode: single
categories:
  - key: total
    name: Total
    enabled: true
    produced_entity: sensor.hp_total_produced
    consumed_entity: sensor.hp_total_consumed
    aux_entity: sensor.aux_heater_heating_energy
    aux_entity2: sensor.aux_heater_dhw_energy
    aux_included: false
```

### DHW tank with separately measured auxiliary heat

If the heat pump's production sensor does not measure heat from the tank's electric heater, enable **Add auxiliary heat missing from the production sensor (COP 1)** for the DHW category, or set `add_aux_heat: true` in YAML.

```yaml
type: custom:cop-scop-card
categories:
  - key: dhw
    name: Hot Water
    enabled: true
    produced_entity: sensor.hp_dhw_produced
    consumed_entity: sensor.hp_dhw_consumed
    aux_entity: sensor.tank_heater_energy
    aux_included: false
    add_aux_heat: true
```

By default, `add_aux_heat` is off. When enabled, the card adds the configured auxiliary heaters' electricity use to produced heat, assuming 1 kWh of electricity contributes 1 kWh of heat. Use it when the production sensor excludes heat from all auxiliary heaters configured for that category. Set `aux_included` independently based on whether the main consumption sensor already counts their electricity use.

### EU class mode (space heating)

```yaml
type: custom:cop-scop-card
title: EU Classes
mode: table
show_classes: true
class_mode: eu_space_heating
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced
    consumed_entity: sensor.hp_heat_consumed
```

### Custom thresholds and colors

```yaml
type: custom:cop-scop-card
title: Custom Classes
show_classes: true
class_mode: custom
custom_class_thresholds:
  A+++: 4.7
  A++: 4.2
  A+: 3.6
  A: 3.1
  B: 2.6
  C: 2.2
  D: 1.9
  E: 1.6
  F: 1.3
  G: 0.0
class_colors:
  A+++: '#00c853'
  A++: '#64dd17'
  A+: '#cddc39'
  A: '#ffeb3b'
  B: '#ffc107'
  C: '#ff9800'
  D: '#ff5722'
  E: '#f44336'
  F: '#d32f2f'
  G: '#9e9e9e'
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced
    consumed_entity: sensor.hp_heat_consumed
```

### Custom month/year ranges

```yaml
type: custom:cop-scop-card
title: Custom Periods
month_days: 21
year_days: 300
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced
    consumed_entity: sensor.hp_heat_consumed
```

### Mixed units with manual overrides

```yaml
type: custom:cop-scop-card
title: Mixed Units
mode: single
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.hp_heat_produced_wh
    consumed_entity: sensor.hp_heat_consumed_kwh
    produced_scale: 0.001 # Optional override to convert source value to kWh
```

## Configuration

The [dashboard instructions](#add-the-card-to-a-dashboard) show how to open the visual editor.

### YAML Configuration

```yaml
type: custom:cop-scop-card
title: Heat Pump Stats
mode: single # 'single' or 'table'
refresh_minutes: 60
show_classes: true
class_mode: custom # 'none', 'custom', 'eu_space_heating', 'eu_space_heating_lowtemp'
categories:
  - key: heating
    name: Heating
    enabled: true
    produced_entity: sensor.heat_pump_heating_energy_produced
    consumed_entity: sensor.heat_pump_heating_energy_consumed
    produced_scale: 0.001 # Optional. Use when entity unit metadata is wrong/missing (for Wh -> kWh)
    consumed_scale: 1 # Optional. Scale override applied before COP calculation
    aux_entity: sensor.aux_heater_energy
    aux_scale: 0.001 # Optional. Same logic for aux entities
    aux_included: false # Set to true if consumed_entity already includes aux_entity
    add_aux_heat: false # Set to true if produced_entity excludes heat from the auxiliary heater(s)
  - key: dhw
    name: Hot Water
    enabled: true
    produced_entity: sensor.heat_pump_dhw_energy_produced
    consumed_entity: sensor.heat_pump_dhw_energy_consumed
  - key: total
    name: Total
    enabled: true
    consumed_entity: sensor.heat_pump_total_energy_consumed
    aux_entity: sensor.aux_heater_heating_energy # e.g. aux for heating
    aux_entity2: sensor.aux_heater_dhw_energy # e.g. aux for DHW
    aux2_scale: 0.001 # Optional override for aux_entity2
```

The card normalizes all energy values to `kWh` before computing COP/SCOP. Supported automatic units are `Wh`, `kWh`, and `MWh`. If an entity exposes a different or missing `unit_of_measurement`, you can set `produced_scale`, `consumed_scale`, `aux_scale`, or `aux2_scale` manually.

The card accepts 0–4 decimal places, a refresh interval of 5–240 minutes, and 1–3660 days for the configurable periods. If a sensor needed for a calculation has no long-term statistics, the card displays a dash for the affected COP/SCOP value and lists the missing sensors.

## Development

Use Node.js 24 and run `npm ci --ignore-scripts`. Edit translations in `translations/<language>.json` and run `npm run check:translations`. After changing source files or translations, run `npm test` and `npm run build`. The latter bundles Lit into the single `cop-scop-card.js` file installed by HACS. CI runs `npm run check:dist` to verify that this file matches the source and locked dependencies.

## Changelog

### 1.7.0

* Added a compact category overview that switches from tiles to a comparison table when the card has enough room.
* Updated the single-category view to use one, two or four columns based on the card's width and keep energy values with their units.

### 1.6.0

* Added automatic language switching and English fallback for the card and editor in 15 languages.
* Localized period labels, numbers, configuration fields, warnings and errors.
* Added translation completeness checks to CI.

### 1.5.0

* Added optional auxiliary heat estimation at COP 1 when the production sensor does not measure heat from the auxiliary heater.
* Added dashboard setup instructions and troubleshooting for the card picker.
* Isolated statistics by card and session, reused matching in-flight Recorder requests, and added backoff after request failures.
* Corrected labels for custom periods and the setting that hides energy class badges. Missing statistics now show a warning and suppress affected COP/SCOP values.
* Bundled Lit locally and added reproducible build and regression checks.

### 1.4.0

* Added automatic normalization of `Wh`, `kWh`, and `MWh` to `kWh`.
* Added manual per-entity scale overrides: `produced_scale`, `consumed_scale`, `aux_scale`, `aux2_scale`.
* Added warning when an entity uses an unsupported unit without a manual override.
* Updated documentation with mixed-unit examples.

### 1.3.5

* Added `aux_included` toggle for more accurate COP calculation when auxiliary heating is already part of the main consumption sensor.
* Improved caching and editor behavior.

## Support

If you run into issues or have a feature request, please open an issue here:
https://github.com/VitisEK/cop-scop-card/issues

## License

COP/SCOP Card is licensed under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`). The bundled Lit code retains its BSD 3-Clause license notice.
