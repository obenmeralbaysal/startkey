import { contentHref } from "./desk-content.ts";
import { deskPath, type DeskSection } from "./desk-routes.ts";
import { withLang } from "./portal-ux.ts";

export type DeskShellIcon = "chart" | "inbox" | "grid" | "people" | "tag" | "globe" | "home";

export type DeskShellLink = {
  href: string;
  label: string;
  icon: DeskShellIcon;
  current: boolean;
};

const MENU: Array<{ section: DeskSection; label: string; icon: DeskShellIcon; adminOnly: boolean }> = [
  { section: "panel", label: "Panel", icon: "chart", adminOnly: false },
  { section: "basvurular", label: "Başvurular", icon: "inbox", adminOnly: false },
  { section: "ofisler", label: "Ofisler", icon: "grid", adminOnly: false },
  { section: "danismanlar", label: "Danışmanlar", icon: "people", adminOnly: true },
  { section: "portfoyler", label: "Portföyler", icon: "tag", adminOnly: true },
];

/** Same HQ desk chrome as DeskApp: Panel through Ofis, with İçerik before Ofis. */
export function hqDeskLinks(options: {
  lang: string;
  canSeeHq: boolean;
  contentLabel: string;
  current: DeskSection | "icerik";
}): DeskShellLink[] {
  return [
    ...MENU.filter((item) => options.canSeeHq || !item.adminOnly).map((item) => ({
      href: withLang(deskPath(item.section), options.lang),
      label: item.label,
      icon: item.icon,
      current: options.current === item.section,
    })),
    {
      href: contentHref("pages", options.lang),
      label: options.contentLabel,
      icon: "globe",
      current: options.current === "icerik",
    },
    {
      href: withLang("/portal/office", options.lang),
      label: "Ofis",
      icon: "home",
      current: false,
    },
  ];
}
