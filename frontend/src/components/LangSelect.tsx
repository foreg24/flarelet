import { Languages } from "lucide-react";
import { LANGS } from "../i18n";
import { useApp, type Lang } from "../state";

/** Language picker (home page, guest sidebar and Settings). The choice follows the account when signed in. */
export function LangSelect({ compact = false }: { compact?: boolean }) {
  const { prefs, setPrefs } = useApp();
  return (
    <label className={`lang-select${compact ? " compact" : ""}`}>
      <Languages aria-hidden />
      <select value={prefs.lang} onChange={(e) => setPrefs({ lang: e.target.value as Lang })} aria-label="Language">
        {LANGS.map((l) => <option key={l.id} value={l.id}>{compact ? l.id.toUpperCase() : l.label}</option>)}
      </select>
    </label>
  );
}
