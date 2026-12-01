import {
  Home,
  Receipt,
  BarChart3,
  Wallet,
  Tags,
  Settings,
} from "lucide-react";

const ICON_MAP = {
  home: Home,
  receipt: Receipt,
  "bar-chart": BarChart3,
  wallet: Wallet,
  tags: Tags,
  settings: Settings,
};

export function NavIcon({ name, className = "w-5 h-5" }) {
  const IconComponent = ICON_MAP[name] || Home;
  return <IconComponent className={className} aria-hidden="true" />;
}
