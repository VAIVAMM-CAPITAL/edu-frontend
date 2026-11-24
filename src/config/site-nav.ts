export type NavItem = {
  label: string;
  href: string;
};

/** Primary marketing navigation - use `/#section` for homepage anchors. */
export const PRIMARY_NAV: NavItem[] = [
  { label: "Browse modules", href: "/courses" },
  { label: "Membership plans", href: "/#chapter-plans" },
  { label: "About", href: "/about" },
  { label: "Contact & Support", href: "/contact" },
];

/**
 * Header plan (one source of truth for both headers):
 * - Public site: the same links for everyone; the right side changes with
 *   who is looking (signed out: Sign in + Start learning; user: Cart + My
 *   dashboard; admin: Admin console).
 * - Learner area: the same bar design, with app links in this order.
 */
export const LEARNER_NAV: Array<NavItem & { tour: string; wideOnly?: boolean }> = [
  { label: "Dashboard", href: "/learner/dashboard", tour: "dashboard" },
  { label: "My learning", href: "/learner/my-courses", tour: "learning" },
  { label: "Browse modules", href: "/learner/courses", tour: "browse" },
  { label: "Certificates", href: "/learner/certificates", tour: "certificates", wideOnly: true },
];

/** Where a signed-in person's main button on the public site goes. */
export function signedInHome(role: string | null | undefined): NavItem {
  return role === "PLATFORM_ADMIN" ? { label: "Admin console", href: "/admin/dashboard" } : { label: "My dashboard", href: "/learner/dashboard" };
}

