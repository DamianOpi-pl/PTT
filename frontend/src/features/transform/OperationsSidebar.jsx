/**
 * Sidebar with all tools, grouped by category and searchable in plain language.
 */
import { useState } from 'react';
import { groupOperations } from './engine/registry.js';

export default function OperationsSidebar({ selectedName, onSelect }) {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(() => new Set());
  const groups = groupOperations(search);
  const isSearching = search.trim() !== '';

  const toggleCategory = (category) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  return (
    <nav className="operations-sidebar" aria-label="Narzędzia">
      <div className="sidebar-search">
        <input
          type="search"
          className="sidebar-search-input"
          placeholder="Co chcesz zrobić?"
          aria-label="Szukaj narzędzi"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {groups.length === 0 && (
        <p className="sidebar-empty">
          Nic nie znaleziono. Spróbuj innych słów, np. „duplikaty”, „sortuj” albo „email”.
        </p>
      )}

      {groups.map(({ category, operations }) => {
        const containsSelected = operations.some((op) => op.name === selectedName);
        const isCollapsed = !isSearching && !containsSelected && collapsed.has(category);
        return (
          <div key={category} className="operation-category">
            <button
              type="button"
              className="category-toggle"
              onClick={() => toggleCategory(category)}
              aria-expanded={!isCollapsed}
            >
              <span className="category-name">{category}</span>
              {!isSearching && <span className="category-count">({operations.length})</span>}
              <span className={`category-chevron${isCollapsed ? ' collapsed' : ''}`}>▾</span>
            </button>

            {!isCollapsed &&
              operations.map((op) => (
                <button
                  type="button"
                  key={op.name}
                  className={`operation-option${selectedName === op.name ? ' active' : ''}`}
                  aria-pressed={selectedName === op.name}
                  title={op.description}
                  onClick={() => onSelect(op)}
                >
                  <span className="operation-option-label">{op.label}</span>
                </button>
              ))}
          </div>
        );
      })}
    </nav>
  );
}
