/**
 * Options of the selected tool, generated from its parameter list.
 */
export default function ParametersPanel({ operation, values, onChange, missing }) {
  if (operation.parameters.length === 0) {
    return null;
  }

  const missingNames = new Set(missing.map((param) => param.name));
  const setValue = (name, value) => onChange({ ...values, [name]: value });
  const fieldId = (param) => `param-${operation.name}-${param.name}`;

  return (
    <div className="parameters-panel">
      <div className="parameters-grid">
        {operation.parameters.map((param) => (
          <div key={param.name} className="param-group">
            {param.type === 'boolean' && (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={values[param.name] ?? param.default ?? false}
                  onChange={(e) => setValue(param.name, e.target.checked)}
                />
                <span>{param.description}</span>
              </label>
            )}

            {param.type === 'string' && (
              <div className={`param-field${missingNames.has(param.name) ? ' param-missing' : ''}`}>
                <label htmlFor={fieldId(param)}>
                  {param.description}
                  {param.required && <span className="param-required"> (wymagane)</span>}
                </label>
                <input
                  id={fieldId(param)}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={values[param.name] ?? param.default ?? ''}
                  onChange={(e) => setValue(param.name, e.target.value)}
                />
                {param.hint && <span className="param-hint">{param.hint}</span>}
              </div>
            )}

            {param.type === 'text' && (
              <div className={`param-field${missingNames.has(param.name) ? ' param-missing' : ''}`}>
                <label htmlFor={fieldId(param)}>
                  {param.description}
                  {param.required && <span className="param-required"> (wymagane)</span>}
                </label>
                <textarea
                  id={fieldId(param)}
                  className="param-textarea"
                  rows={3}
                  spellCheck={false}
                  value={values[param.name] ?? param.default ?? ''}
                  onChange={(e) => setValue(param.name, e.target.value)}
                />
              </div>
            )}

            {param.type === 'choice' && (
              <div className="param-field">
                <label htmlFor={fieldId(param)}>{param.description}</label>
                <select
                  id={fieldId(param)}
                  value={values[param.name] ?? param.default}
                  onChange={(e) => setValue(param.name, e.target.value)}
                >
                  {param.choices.map((choice) => (
                    <option key={choice} value={choice}>
                      {choice}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
