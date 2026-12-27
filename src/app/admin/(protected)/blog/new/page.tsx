import { notFound } from "next/navigation";
import { BLOG_ENABLED } from "@/lib/blog";
import NewPostClient from "./NewPostClient";

export default function NewPostPage() {
  if (!BLOG_ENABLED) notFound();
  return <NewPostClient />;
}
