import type { Metadata } from "next";
import { listTestimonials } from "@/app/api/admin/testimonials/view";
import TestimonialsScreen from "@/components/admin/activity/TestimonialsScreen";

export const metadata: Metadata = { title: "Témoignages" };

export default async function TestimonialsPage() {
  return <TestimonialsScreen initial={await listTestimonials()} />;
}
