// A starting icon from the goal's name; you can change it afterwards.
export function guessIcon(name) {
  const n = name.toLowerCase();
  if (/emergenc|rainy|safety/.test(n)) return 'shield';
  if (/trip|travel|holiday|vacation|flight|japan|europe/.test(n)) return 'plane';
  if (/car|bike|motor|tesla/.test(n)) return 'car';
  if (/house|home|flat|hdb|condo|rent|reno/.test(n)) return 'home';
  if (/gift|birthday|christmas|wedding/.test(n)) return 'gift';
  if (/school|study|course|degree|education|tuition/.test(n)) return 'cap';
  if (/health|medical|wellness|parent/.test(n)) return 'heart';
  return 'savings';
}

// A goal called "Investments", "My portfolio"… follows your actual holdings.
export const followsInvestments = (name) => /\b(invest(ments?|ing)?|portfolio)\b/i.test(name);
