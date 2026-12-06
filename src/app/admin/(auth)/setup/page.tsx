import { redirect } from "next/navigation";

/** There is no separate setup step any more: the 6-digit passkey signs in directly. */
export default function SetupPage() {
  redirect("/admin");
}
