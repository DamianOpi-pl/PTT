/**
 * Parameters Form Component
 */
export default function ParametersForm({ parameters, values, onChange }) {
  if (!parameters || parameters.length === 0) {
    return null;
  }

  const handleChange = (paramName, value) => {
    onChange({
      ...values,
      [paramName]: value,
    });
  };

  const renderParameter = (param) => {
    const value = values[param.name] ?? param.default;

    switch (param.type) {
      case 'boolean':
        return (
          <div key={param.name} className="param-field">
            <label>
              <input
                type="checkbox"
                checked={value || false}
                onChange={(e) => handleChange(param.name, e.target.checked)}
              />
              <span>{param.description}</span>
            </label>
          </div>
        );

      case 'choice':
        return (
          <div key={param.name} className="param-field">
            <label htmlFor={param.name}>{param.description}</label>
            <select
              id={param.name}
              value={value || param.default}
              onChange={(e) => handleChange(param.name, e.target.value)}
            >
              {param.choices.map((choice) => (
                <option key={choice} value={choice}>
                  {choice}
                </option>
              ))}
            </select>
          </div>
        );

      case 'string':
        return (
          <div key={param.name} className="param-field">
            <label htmlFor={param.name}>
              {param.description}
              {param.required && <span className="required">*</span>}
            </label>
            <input
              type="text"
              id={param.name}
              value={value || ''}
              onChange={(e) => handleChange(param.name, e.target.value)}
              required={param.required}
            />
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="parameters-form">
      <h4>Parameters</h4>
      {parameters.map(renderParameter)}
    </div>
  );
}
