import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { PageIntro } from "@/components/Section";
import { Testimonials } from "@/components/Testimonials";
import { testimonials } from "@/lib/site";

export const metadata: Metadata = {
  title: "Testimonials",
  description: "What founders and mentors say about working with Mark Vincent Madrid.",
};

export default function TestimonialsPage() {
  return (
    <>
      <PageIntro title="testimonials">Words from founders, mentors and collaborators.</PageIntro>
      <Testimonials items={testimonials} detailed />
      <Footer />
    </>
  );
}
