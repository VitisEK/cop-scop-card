import en from "./translations/en.json" with { type: "json" };
import de from "./translations/de.json" with { type: "json" };
import nl from "./translations/nl.json" with { type: "json" };
import fr from "./translations/fr.json" with { type: "json" };
import es from "./translations/es.json" with { type: "json" };
import it from "./translations/it.json" with { type: "json" };
import pl from "./translations/pl.json" with { type: "json" };
import cs from "./translations/cs.json" with { type: "json" };
import sv from "./translations/sv.json" with { type: "json" };
import pt from "./translations/pt.json" with { type: "json" };
import ptBR from "./translations/pt-BR.json" with { type: "json" };
import nb from "./translations/nb.json" with { type: "json" };
import da from "./translations/da.json" with { type: "json" };
import fi from "./translations/fi.json" with { type: "json" };
import sk from "./translations/sk.json" with { type: "json" };

const catalogs = { en, de, nl, fr, es, it, pl, cs, sv, pt, "pt-BR": ptBR, nb, da, fi, sk };
export const LANGUAGES = Object.keys(catalogs);

export function normLang(hass, config) {
  const override = config?.language;
  const tag = String(override && override !== "auto" ? override : hass?.language || "en")
    .replaceAll("_", "-").toLowerCase();
  if (/^pt-br(-|$)/.test(tag)) return "pt-BR";
  const base = tag.split("-")[0];
  return Object.hasOwn(catalogs, base) ? base : "en";
}

export function localize(hass, config) {
  const catalog = catalogs[normLang(hass, config)];
  return key => Object.hasOwn(en, key) ? catalog[key] || en[key] : key;
}
