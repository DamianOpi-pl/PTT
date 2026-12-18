/**
 * Help page. Generated from the operation registry, so it can never drift
 * from what the tools actually do: every example is computed by running the tool.
 */
import { Link } from 'react-router-dom';
import PageLayout from '../../components/PageLayout';
import { OPERATIONS, groupOperations, runExample } from '../transform/engine/registry.js';
import './help.css';

const CATEGORIES = groupOperations().map(({ category, operations }) => ({
  name: category,
  operations: operations.map((operation) => ({ operation, example: runExample(operation) })),
}));

function OpCard({ operation, example }) {
  const options = operation.parameters.map((param) => param.description).join(' · ');
  return (
    <div className="op-card">
      <div className="op-card-header">
        <h3 className="op-name">
          <Link to={`/?tool=${operation.name}`} title="Open this tool">
            {operation.label} →
          </Link>
        </h3>
        <p className="op-desc">{operation.description}</p>
      </div>
      <div className="op-examples">
        <div className="op-example">
          <p className="op-example-label">Before</p>
          <pre>{example.input}</pre>
        </div>
        <div className="op-example">
          <p className="op-example-label">After</p>
          <pre>{example.output}</pre>
        </div>
      </div>
      {options && (
        <div className="op-params">
          <span className="op-params-label">Options:</span> {options}
        </div>
      )}
    </div>
  );
}

export default function Help() {
  return (
    <PageLayout>
      <div className="help-page">
        <h1>What can I do here?</h1>
        <p className="help-subtitle">
          {OPERATIONS.length} tools in {CATEGORIES.length} groups. Paste your text or drop a file, pick a tool,
          and the result appears right away. Everything happens in your browser — your text is not sent anywhere.
        </p>
        {CATEGORIES.map((category) => (
          <section key={category.name} className="help-category">
            <h2 className="help-category-title">{category.name}</h2>
            {category.operations.map(({ operation, example }) => (
              <OpCard key={operation.name} operation={operation} example={example} />
            ))}
          </section>
        ))}
      </div>
    </PageLayout>
  );
}
