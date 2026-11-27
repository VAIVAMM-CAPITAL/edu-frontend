import { redirect } from "next/navigation";

/** Profile now lives in the account settings screen. */
export default function ProfileRedirect() {
    redirect("/instructor/settings");
}
