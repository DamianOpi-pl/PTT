/**
 * Statistics Component
 */
export default function Statistics({ data }) {
  if (!data) return null;

  const { input, output } = data;

  return (
    <div className="statistics">
      <h3>Statistics</h3>
      <div className="stats-grid">
        <div className="stat-card">
          <h4>Input</h4>
          <div className="stat-item">
            <span>Lines:</span>
            <strong>{input.lines}</strong>
          </div>
          <div className="stat-item">
            <span>Words:</span>
            <strong>{input.words}</strong>
          </div>
          <div className="stat-item">
            <span>Characters:</span>
            <strong>{input.characters}</strong>
          </div>
        </div>

        <div className="stat-card">
          <h4>Output</h4>
          <div className="stat-item">
            <span>Lines:</span>
            <strong>{output.lines}</strong>
          </div>
          <div className="stat-item">
            <span>Words:</span>
            <strong>{output.words}</strong>
          </div>
          <div className="stat-item">
            <span>Characters:</span>
            <strong>{output.characters}</strong>
          </div>
        </div>

        <div className="stat-card">
          <h4>Changes</h4>
          <div className="stat-item">
            <span>Lines:</span>
            <strong className={output.lines > input.lines ? 'increase' : 'decrease'}>
              {output.lines - input.lines > 0 ? '+' : ''}
              {output.lines - input.lines}
            </strong>
          </div>
          <div className="stat-item">
            <span>Words:</span>
            <strong className={output.words > input.words ? 'increase' : 'decrease'}>
              {output.words - input.words > 0 ? '+' : ''}
              {output.words - input.words}
            </strong>
          </div>
          <div className="stat-item">
            <span>Characters:</span>
            <strong className={output.characters > input.characters ? 'increase' : 'decrease'}>
              {output.characters - input.characters > 0 ? '+' : ''}
              {output.characters - input.characters}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
