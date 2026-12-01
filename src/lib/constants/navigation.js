export const MOBILE_NAV_ITEMS = [
  { label: "Home", href: "/dashboard", icon: "home" },
  { label: "Transactions", href: "/transactions", icon: "receipt" },
  { label: "Reports", href: "/reports", icon: "bar-chart" },
  { label: "Budgets", href: "/budgets", icon: "wallet" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

export const DESKTOP_NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "home" },
  { label: "Transactions", href: "/transactions", icon: "receipt" },
  { label: "Reports", href: "/reports", icon: "bar-chart" },
  { label: "Budgets", href: "/budgets", icon: "wallet" },
  { label: "Categories", href: "/categories", icon: "tags" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

export const PAGE_TITLES = {
  "/dashboard": {
    title: "Dashboard",
    subtitle: "Overview of your personal expenses in INR",
  },
  "/transactions": {
    title: "Transactions",
    subtitle: "Search, filter, and manage your recorded expenses",
  },
  "/reports": {
    title: "Reports & Analytics",
    subtitle: "Monthly spending trends, comparisons, and CSV export",
  },
  "/budgets": {
    title: "Budgets",
    subtitle: "Track monthly and category spending limits",
  },
  "/categories": {
    title: "Categories",
    subtitle: "Manage expense categories and subcategories",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Preferences, voice recognition, appearance, and backups",
  },
};
