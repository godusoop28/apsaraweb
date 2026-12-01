import { redirect } from "next/navigation";

export default function InversionistasIndex() {
  redirect("/inversiones?tab=inversionistas");
}
