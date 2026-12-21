import { redirect } from "next/navigation";

import { categoryPath, landingCategory } from "@/tools/categories";

export default function RootRedirect() {
  redirect(categoryPath(landingCategory().slug));
}
