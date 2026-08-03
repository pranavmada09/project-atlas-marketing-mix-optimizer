import {
  ArrowUpRight,
  ChartNoAxesCombined,
  FlaskConical,
  Gauge,
  LibraryBig,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';

export type AtlasPageId =
  | 'executive-answer'
  | 'discovery-studio'
  | 'budget-lab'
  | 'scenario-lab'
  | 'why-trust-atlas'
  | 'executive-brief';

export interface NavItem {
  id: AtlasPageId;
  number: string;
  title: string;
  icon: LucideIcon;
  route: string;
  aliases: readonly string[];
  accessibleLabel: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'executive-answer',
    number: '01',
    title: 'Executive Answer',
    icon: ArrowUpRight,
    route: '/executive',
    aliases: [],
    accessibleLabel: 'Executive Answer',
  },
  {
    id: 'discovery-studio',
    number: '02',
    title: 'Discovery Studio',
    icon: LibraryBig,
    route: '/analysis',
    aliases: [],
    accessibleLabel: 'Discovery Studio',
  },
  {
    id: 'budget-lab',
    number: '03',
    title: 'Budget Lab',
    icon: Gauge,
    route: '/budget',
    aliases: ['/'],
    accessibleLabel: 'Budget Lab',
  },
  {
    id: 'scenario-lab',
    number: '04',
    title: 'Scenario Lab',
    icon: FlaskConical,
    route: '/forecast',
    aliases: [],
    accessibleLabel: 'Scenario Lab',
  },
  {
    id: 'why-trust-atlas',
    number: '05',
    title: 'Why Trust ATLAS?',
    icon: ChartNoAxesCombined,
    route: '/intelligence',
    aliases: [],
    accessibleLabel: 'Why Trust ATLAS?',
  },
  {
    id: 'executive-brief',
    number: '06',
    title: 'Executive Brief',
    icon: ScrollText,
    route: '/reports',
    aliases: [],
    accessibleLabel: 'Executive Brief',
  },
] as const;

function pathMatches(pathname: string, route: string) {
  if (route === '/') return pathname === '/';
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function navItemMatchesPath(item: NavItem, pathname: string) {
  return (
    pathMatches(pathname, item.route) ||
    item.aliases.some((alias) => pathMatches(pathname, alias))
  );
}

export function getNavItemForPath(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => navItemMatchesPath(item, pathname));
}
