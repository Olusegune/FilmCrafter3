import { LANGUAGES, language, setLanguage } from "./i18n";

/** The language choice, readable whatever language the app is in: someone who cannot read the screen can still find it. */
export function LanguagePicker() {
  return (
    <label className="lang-pick" title="Language · 언어 · 语言">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.4 3.8 5.4 3.8 9s-1.2 6.6-3.8 9c-2.6-2.4-3.8-5.4-3.8-9S9.4 5.4 12 3z" /></svg>
      <select aria-label="Language · 언어 · 语言" value={language()} onChange={(e) => setLanguage(e.target.value)}>
        {LANGUAGES.map((l) => <option key={l.id} value={l.id} lang={l.id}>{l.name}</option>)}
      </select>
    </label>
  );
}
