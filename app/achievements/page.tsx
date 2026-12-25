import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Photos } from "@/components/Photos";
import { PageIntro } from "@/components/Section";
import { achievements } from "@/lib/site";

export const metadata: Metadata = { title: "Achievements", description: "Research awards, hackathons and speaking by Mark Vincent Madrid." };

export default function Achievements() {
  return (
    <>
      <PageIntro title="achievements">Research, competitions and workshops.</PageIntro>
      <Photos items={achievements} notes />
      <Footer />
    </>
  );
}
