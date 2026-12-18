import { CONFIGURABLE_CHECKS, LOCKED_RED_CHECKS, type CheckStance, type OrangeSettings } from "../lib/orange-settings";

export function OrangeSettingsPanel({
  value,
  onChange,
}: {
  value: OrangeSettings;
  onChange: (next: OrangeSettings) => void;
}) {
  function setStance(id: keyof OrangeSettings, stance: CheckStance) {
    onChange({ ...value, [id]: stance });
  }

  return (
    <fieldset className="orange-settings" data-testid="orange-settings">
      <legend>Prüfstufe</legend>
      <p className="disclaimer">
        Gilt in diesem Browser. IBAN und Lieferantenliste bleiben immer rot. Eine
        Einstellung macht nichts grün.
      </p>
      <ul>
        {LOCKED_RED_CHECKS.map((check) => (
          <li key={check.id}>
            <span>{check.label}</span>
            <span className="stance-locked">Immer rot</span>
          </li>
        ))}
        {CONFIGURABLE_CHECKS.map((check) => (
          <li key={check.id}>
            <span>{check.label}</span>
            <label>
              <input
                type="radio"
                name={`stance-${check.id}`}
                checked={value[check.id] === "orange"}
                onChange={() => setStance(check.id, "orange")}
              />
              Orange, zweite Prüfung
            </label>
            <label>
              <input
                type="radio"
                name={`stance-${check.id}`}
                checked={value[check.id] === "red"}
                onChange={() => setStance(check.id, "red")}
              />
              Rot, kritisch für mich
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
