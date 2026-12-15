export type NavItem = {
  /** Short label for the desktop header row. */
  label: string;
  href: string;
  /** Full name for the mobile menu and the link's hover text. */
  fullLabel?: string;
};

/** Primary marketing navigation - use `/#section` for homepage anchors. */
export const PRIMARY_NAV: NavItem[] = [
  { label: "Modules", href: "/courses", fullLabel: "Browse modules" },
  { label: "Plans", href: "/#chapter-plans", fullLabel: "Membership plans" },
  { label: "Market news", href: "/news" },
  { label: "Blog", href: "/blogs" },
  { label: "About", href: "/about" },
  { label: "Support", href: "/contact", fullLabel: "Contact & Support" },
];

/**
 * Header plan (one source of truth for both headers):
 * - Public site: the same links for everyone; the right side changes with
 *   who is looking (signed out: Sign in + Start learning; user: Cart + My
 *   dashboard; admin: Admin console).
 * - Learner area: the same bar design, with app links in this order.
 */
export const LEARNER_NAV: Array<NavItem & { tour: string }> = [
  { label: "Dashboard", href: "/learner/dashboard", tour: "dashboard" },
  { label: "My learning", href: "/learner/my-courses", tour: "learning" },
  { label: "Browse modules", href: "/learner/courses", tour: "browse" },
  { label: "Certificates", href: "/learner/certificates", tour: "certificates" },
  ...(process.env.NEXT_PUBLIC_LIVE_CLASSES_ENABLED === "true" ? [{ label: "Live Classes", href: "/learner/live-classes", tour: "live-classes" }] : []),
];

/** Where a signed-in person's main button on the public site goes. */
export function signedInHome(role: string | null | undefined): NavItem {
  return role === "PLATFORM_ADMIN" ? { label: "Admin console", href: "/admin/dashboard" } : { label: "My dashboard", href: "/learner/dashboard" };
}
