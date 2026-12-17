import { redirect } from "next/navigation";

/**
 * Old Promoting Assistant route — moved owner-only to
 * /owner/marketing/promoting (owner decision Dec 7, 2026: agents are
 * invisible to everyone except the owner). Kept as a redirect so old
 * links/bookmarks land on the new page; the owner layout + middleware
 * still bounce non-owners.
 */
export default function PromotingRedirect() {
  redirect("/owner/marketing/promoting");
}
