import { redirect } from "next/navigation";

export default function AccessProfilesPage() {
  redirect("/auth/sign-in?next=%2Fdashboard");
}
