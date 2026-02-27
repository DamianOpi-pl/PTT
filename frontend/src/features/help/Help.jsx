import PageLayout from '../../components/PageLayout';
import './help.css';

const CATEGORIES = [
  {
    name: 'Lines',
    operations: [
      {
        name: 'Remove Empty Lines',
        desc: 'Deletes all blank lines from the text.',
        input: 'line1\n\nline2\n\nline3',
        output: 'line1\nline2\nline3',
      },
      {
        name: 'Remove Duplicates',
        desc: 'Removes repeated lines, keeping only the first occurrence.',
        input: 'apple\nbanana\napple\ncherry',
        output: 'apple\nbanana\ncherry',
        params: 'keep order · case-insensitive · trim before compare',
      },
      {
        name: 'Sort Lines',
        desc: 'Sorts all lines alphabetically.',
        input: 'banana\napple\ncherry',
        output: 'apple\nbanana\ncherry',
        params: 'descending · case-insensitive',
      },
      {
        name: 'Normalize Newlines',
        desc: 'Converts all line endings to a consistent format.',
        input: 'line1\r\nline2\r\nline3',
        output: 'line1\nline2\nline3',
        params: 'target: LF or CRLF',
      },
      {
        name: 'Reverse Order',
        desc: 'Reverses the order of all lines.',
        input: 'first\nsecond\nthird',
        output: 'third\nsecond\nfirst',
      },
      {
        name: 'Shuffle Lines',
        desc: 'Randomly reorders lines.',
        input: 'a\nb\nc\nd',
        output: 'c\na\nd\nb',
        params: 'seed (optional, for reproducible shuffle)',
      },
      {
        name: 'Join Lines',
        desc: 'Collapses multiple lines into a single line with a delimiter.',
        input: 'apple\nbanana\ncherry',
        output: 'apple, banana, cherry',
        params: 'delimiter (default: ", ")',
      },
      {
        name: 'Split Into Lines',
        desc: 'Expands a delimited string into one item per line.',
        input: 'apple, banana, cherry',
        output: 'apple\nbanana\ncherry',
        params: 'delimiter (default: ",") · trim items',
      },
    ],
  },
  {
    name: 'Text',
    operations: [
      {
        name: 'Find & Replace',
        desc: 'Replaces all occurrences of a search string with another string.',
        input: 'hello there\n(find: hello → replace: hi)',
        output: 'hi there',
        params: 'find · replace · case-sensitive · supports \\n \\t \\r \\\\',
      },
      {
        name: 'Filter by Keywords',
        desc: 'Keeps only lines that contain specified keywords.',
        input: 'info: ok\nerror: fail\nwarn: slow\n(keyword: error)',
        output: 'error: fail',
        params: 'keywords · match mode (any / all) · case-insensitive · invert',
      },
      {
        name: 'Row Filter',
        desc: 'Keeps or removes lines based on whether they contain a substring.',
        input: 'apple pie\nbanana split\napple cider\n(contains: apple)',
        output: 'apple pie\napple cider',
        params: 'text · case-insensitive · invert',
      },
      {
        name: 'Trim Lines',
        desc: 'Removes leading and/or trailing whitespace from every line.',
        input: '  hello  \n  world  ',
        output: 'hello\nworld',
        params: 'mode: both / left / right',
      },
      {
        name: 'Add Prefix / Suffix',
        desc: 'Prepends or appends text to every line.',
        input: 'apple\nbanana\n(prefix: "- ")',
        output: '- apple\n- banana',
        params: 'prefix · suffix',
      },
    ],
  },
  {
    name: 'Format',
    operations: [
      {
        name: 'Uppercase',
        desc: 'Converts all text to uppercase.',
        input: 'Hello World',
        output: 'HELLO WORLD',
      },
      {
        name: 'Lowercase',
        desc: 'Converts all text to lowercase.',
        input: 'Hello World',
        output: 'hello world',
      },
      {
        name: 'Title Case',
        desc: 'Capitalizes the first letter of every word.',
        input: 'the quick brown fox',
        output: 'The Quick Brown Fox',
      },
      {
        name: 'Sentence Case',
        desc: 'Capitalizes the first letter of each sentence.',
        input: 'hello world. how are you.',
        output: 'Hello world. How are you.',
      },
    ],
  },
  {
    name: 'Encoding',
    operations: [
      {
        name: 'Base64 Encode',
        desc: 'Encodes text to Base64.',
        input: 'Hello World',
        output: 'SGVsbG8gV29ybGQ=',
        params: 'url-safe mode',
      },
      {
        name: 'Base64 Decode',
        desc: 'Decodes a Base64 string back to plain text.',
        input: 'SGVsbG8gV29ybGQ=',
        output: 'Hello World',
        params: 'url-safe mode',
      },
      {
        name: 'URL Encode',
        desc: 'Percent-encodes special characters for use in URLs.',
        input: 'hello world & more',
        output: 'hello%20world%20%26%20more',
        params: 'safe chars',
      },
      {
        name: 'URL Decode',
        desc: 'Decodes percent-encoded characters back to plain text.',
        input: 'hello%20world%20%26%20more',
        output: 'hello world & more',
      },
    ],
  },
];

const TOTAL_OPS = CATEGORIES.reduce((sum, cat) => sum + cat.operations.length, 0);

function OpCard({ op }) {
  return (
    <div className="op-card">
      <div className="op-card-header">
        <h3 className="op-name">{op.name}</h3>
        <p className="op-desc">{op.desc}</p>
      </div>
      <div className="op-examples">
        <div className="op-example">
          <p className="op-example-label">Input</p>
          <pre>{op.input}</pre>
        </div>
        <div className="op-example">
          <p className="op-example-label">Output</p>
          <pre>{op.output}</pre>
        </div>
      </div>
      {op.params && (
        <div className="op-params">
          <span className="op-params-label">Parameters:</span>{' '}
          {op.params}
        </div>
      )}
    </div>
  );
}

export default function Help() {
  return (
    <PageLayout>
      <div className="help-page">
        <h1>Operations Reference</h1>
        <p className="help-subtitle">{TOTAL_OPS} operations across {CATEGORIES.length} categories.</p>
        {CATEGORIES.map((cat) => (
          <section key={cat.name} className="help-category">
            <h2 className="help-category-title">{cat.name}</h2>
            {cat.operations.map((op) => (
              <OpCard key={op.name} op={op} />
            ))}
          </section>
        ))}
      </div>
    </PageLayout>
  );
}
