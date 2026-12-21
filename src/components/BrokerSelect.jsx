import Select from './Select.jsx';
import { useMenu } from '../lib/menus.js';

// Pick a brokerage from the list. The current name stays as an option even if
// it's hidden or isn't in the list (say from an import), so it isn't lost.
export default function BrokerSelect({ value, onChange, placeholder = '—', className = 'cell', ...rest }) {
  const { shown, section } = useMenu('brokers');
  const options = [{ value: '', label: placeholder }, ...shown([value]).map((b) => ({ value: b, label: b }))];
  return <Select value={value || ''} onChange={onChange} options={options} edit={[section]} className={`broker-select ${className}`} {...rest} />;
}
