// Small line icons (24×24, stroke-based) used in headers.
const Svg = ({ children, size = 18, className }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const IncomeIcon = (p) => (
  <Svg {...p}>
    <path d="M7 7l10 10" />
    <path d="M17 8v9H8" />
  </Svg>
);

export const ExpenseIcon = (p) => (
  <Svg {...p}>
    <path d="M17 17L7 7" />
    <path d="M7 16V7h9" />
  </Svg>
);

export const SavingsIcon = (p) => (
  <Svg {...p}>
    <path d="M19 9.5c0-3-3.1-5.5-7-5.5S5 6.5 5 9.5c0 1.6.9 3 2.3 4L7 18h3l.5-1.5h3L14 18h3l-.3-4.5c1.4-1 2.3-2.4 2.3-4z" />
    <path d="M10 8h4" />
  </Svg>
);

export const BudgetIcon = (p) => (
  <Svg {...p}>
    <path d="M12 3a9 9 0 1 0 9 9h-9z" />
    <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
  </Svg>
);

export const WalletIcon = (p) => (
  <Svg {...p}>
    <path d="M4 7a2 2 0 0 1 2-2h11v4" />
    <path d="M4 7v10a2 2 0 0 0 2 2h13V9H6a2 2 0 0 1-2-2z" />
    <circle cx="15.5" cy="14" r="1" fill="currentColor" />
  </Svg>
);

export const TrendIcon = (p) => (
  <Svg {...p}>
    <path d="M4 17l5-5 4 4 7-7" />
    <path d="M15 9h5v5" />
  </Svg>
);

export const RefreshIcon = (p) => (
  <Svg size={15} {...p}>
    <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
    <path d="M4 3v5h5" />
    <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
    <path d="M20 21v-5h-5" />
  </Svg>
);

export const ShieldIcon = (p) => (
  <Svg {...p}>
    <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" />
    <path d="M9 12l2 2 4-4" />
  </Svg>
);

export const PlaneIcon = (p) => (
  <Svg {...p}>
    <path d="M10.5 13.5L4 11l1.5-1.5 7 .5 4-4c1-1 2.5-1 3 0s-.5 2-1.5 3l-4 4 .5 7L13 21.5 10.5 15l-3 3v2.5L6 22l-1-3-3-1 1.5-1.5H6l3-3" />
  </Svg>
);

export const CarIcon = (p) => (
  <Svg {...p}>
    <path d="M5 16V12l2-5h10l2 5v4" />
    <path d="M3 16h18v2H3z" />
    <circle cx="7.5" cy="13.5" r="1" fill="currentColor" />
    <circle cx="16.5" cy="13.5" r="1" fill="currentColor" />
    <path d="M6 18v2M18 18v2" />
  </Svg>
);

export const HomeIcon = (p) => (
  <Svg {...p}>
    <path d="M4 11l8-7 8 7" />
    <path d="M6 9.5V20h12V9.5" />
    <path d="M10 20v-5h4v5" />
  </Svg>
);

export const GiftIcon = (p) => (
  <Svg {...p}>
    <path d="M4 10h16v4H4zM5 14h14v7H5zM12 10v11" />
    <path d="M12 10c-2.5 0-4.5-1-4.5-2.8S9.5 4.5 12 10c2.5-5.5 4.5-4.6 4.5-2.8S14.5 10 12 10z" />
  </Svg>
);

export const CapIcon = (p) => (
  <Svg {...p}>
    <path d="M2 9l10-5 10 5-10 5z" />
    <path d="M6 11v5c2 2 10 2 12 0v-5" />
    <path d="M22 9v6" />
  </Svg>
);

export const HeartIcon = (p) => (
  <Svg {...p}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </Svg>
);

export const ChartIcon = (p) => (
  <Svg {...p}>
    <path d="M4 20V4" />
    <path d="M4 20h16" />
    <path d="M7 15l4-4 3 3 5-6" />
  </Svg>
);

export const CoinsIcon = (p) => (
  <Svg {...p}>
    <ellipse cx="9" cy="7" rx="5" ry="2.5" />
    <path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7" />
    <path d="M10 15.4c.6.1 1.2.1 1.8.1 2.8 0 5-1.1 5-2.5" />
    <path d="M4 11v4c0 1.4 2.2 2.5 5 2.5 1 0 1.9-.1 2.7-.4" />
    <ellipse cx="17" cy="13" rx="4" ry="2" />
    <path d="M13 13v4c0 1.1 1.8 2 4 2s4-.9 4-2v-4" />
  </Svg>
);

export const FileIcon = (p) => (
  <Svg {...p}>
    <path d="M6 3h8l4 4v14H6z" />
    <path d="M14 3v4h4M9 12h6M9 16h6" />
  </Svg>
);

export const ListIcon = (p) => (
  <Svg {...p}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </Svg>
);

export const PlusIcon = (p) => (
  <Svg size={14} {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const ChevronDownIcon = (p) => (
  <Svg size={16} {...p}>
    <path d="M6 9l6 6 6-6" />
  </Svg>
);

export const ClockIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);

export const TrashIcon = (p) => (
  <Svg size={15} {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
  </Svg>
);

export const SlidersIcon = (p) => (
  <Svg size={15} {...p}>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </Svg>
);

export const ForkIcon = (p) => (
  <Svg {...p}>
    <path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10" />
    <path d="M17 21V3c-2 1-3.5 3.5-3.5 7v3H17" />
  </Svg>
);

export const BagIcon = (p) => (
  <Svg {...p}>
    <path d="M5 8h14l-1 13H6z" />
    <path d="M9 10V7a3 3 0 0 1 6 0v3" />
  </Svg>
);

export const DumbbellIcon = (p) => (
  <Svg {...p}>
    <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
  </Svg>
);

export const TagIcon = (p) => (
  <Svg {...p}>
    <path d="M3 12V4h8l10 10-8 8z" />
    <circle cx="7.5" cy="8.5" r="1.2" fill="currentColor" />
  </Svg>
);

// One icon per category; your own categories get a tag.
const CATEGORY_ICONS = {
  Food: ForkIcon, Transport: CarIcon, Shopping: BagIcon, Travel: PlaneIcon, Gym: DumbbellIcon,
  Salary: WalletIcon, Freelance: ChartIcon, Tuition: CapIcon, Allowance: GiftIcon, Dividends: CoinsIcon, Interest: TrendIcon,
};
export const CategoryIcon = ({ category, ...p }) => {
  const Icon = CATEGORY_ICONS[category] || TagIcon;
  return <Icon {...p} />;
};
