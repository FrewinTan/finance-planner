import Select from './Select.jsx';

// A button that opens a list of ways to fill in a table.
export default function FillMenu({ label, title, options, onChange }) {
  return (
    <Select
      value={null}
      className="export"
      aria-label={title}
      trigger={
        <>
          {label}
          <svg className="select-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </>
      }
      options={options}
      onChange={onChange}
    />
  );
}
