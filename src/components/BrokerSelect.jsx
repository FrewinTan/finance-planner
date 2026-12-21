import Select from './Select.jsx';
import { BROKERAGES } from '../lib/portfolio.js';

// Pick a brokerage from the list. A name that isn't in the list (say from an
// import) stays as an option, so it isn't lost.
export default function BrokerSelect({ value, onChange, placeholder = '—', className = 'cell', ...rest }) {
  const names = value && !BROKERAGES.includes(value) ? [...BROKERAGES, value] : BROKERAGES;
  const options = [{ value: '', label: placeholder }, ...names.map((b) => ({ value: b, label: b }))];
  return <Select value={value || ''} onChange={onChange} options={options} className={`broker-select ${className}`} {...rest} />;
}
