import Link from "next/link";
import { Townsperson } from "@/components/Sprite";

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-start justify-center">
      <Townsperson from="blue-shirt" zoom={4} walk className="-ml-6 -mb-px" />
      <h1 className="pixel w-full border-t border-line pt-6 text-[32px] leading-10">page not found</h1>
      <p className="mt-2">The address may have changed when this site was rebuilt.</p>
      <Link href="/" className="link mono mt-4">Back to home <i>→</i></Link>
    </div>
  );
}
