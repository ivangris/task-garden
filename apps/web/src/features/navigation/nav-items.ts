import type { NavScreen } from "../../lib/types";

export const navItems: { id: NavScreen; label: string }[] = [
  { id: "capture", label: "Capture" },
  { id: "inbox", label: "Inbox" },
  { id: "planning", label: "Tasks" },
  { id: "projects", label: "Projects" },
  { id: "garden", label: "Garden" },
  { id: "recaps", label: "Recaps" },
  { id: "settings", label: "Settings" },
];

export function currentScreen(): NavScreen {
  const route = window.location.hash.slice(1);
  return navItems.find((item) => item.label.toLowerCase() === route)?.id ?? "capture";
}

export function navigate(screen: NavScreen): void {
  const item = navItems.find((item) => item.id === screen);
  if (item) window.location.hash = item.label.toLowerCase();
}
