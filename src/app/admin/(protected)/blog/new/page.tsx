import { notFound } from "next/navigation";
import { isBlogEnabled } from "@/lib/blog";
import NewPostClient from "./NewPostClient";

export default async function NewPostPage() {
  if (!(await isBlogEnabled())) notFound();
  return <NewPostClient />;
}
