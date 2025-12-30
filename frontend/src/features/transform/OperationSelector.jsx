/**
 * Operation Selector Component
 */
export default function OperationSelector({ operations, selected, onSelect }) {
  return (
    <div className="operation-selector">
      <label htmlFor="operation">Select Operation</label>
      <select
        id="operation"
        value={selected?.name || ''}
        onChange={(e) => {
          const op = operations.find((o) => o.name === e.target.value);
          onSelect(op);
        }}
      >
        {operations.map((op) => (
          <option key={op.name} value={op.name}>
            {op.description}
          </option>
        ))}
      </select>
    </div>
  );
}
