import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Chat } from "@/components/Chat";
import { Community } from "@/components/Community";
import { Glide } from "@/components/Glide";
import { Rail } from "@/components/Rail";
import { Tour } from "@/components/Tour";
import { site, socials } from "@/lib/site";
import "./globals.css";

const pixel = localFont({ src: "./fonts/geist-pixel-square.woff2", weight: "400", variable: "--pixel", display: "swap" });
const mono = localFont({ src: "./fonts/geist-mono.woff2", weight: "100 900", variable: "--geist-mono", display: "swap" });
const roobert = localFont({
  src: [
    { path: "./fonts/roobert-regular.woff2", weight: "400" },
    { path: "./fonts/roobert-medium.woff2", weight: "500" },
    { path: "./fonts/roobert-semibold.woff2", weight: "600" },
  ],
  variable: "--roobert",
  display: "swap",
});

const title = `${site.name}, ${site.role}`;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: title, template: `%s | ${site.name}` },
  description: site.description,
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  alternates: { canonical: "./" },
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" }, apple: "/apple-touch-icon.png" },
  verification: { google: "google10bada07f6e0f07c" },
  openGraph: { type: "website", siteName: site.name, title, description: site.description, images: [{ url: "/og.png", width: 1200, height: 630, alt: `Portrait of ${site.name} in black and white` }] },
  twitter: { card: "summary_large_image", creator: "@mark_devv", title, description: site.description, images: ["/og.png"] },
};

// when a phone's keyboard opens, the page gets shorter instead of being pushed up out of sight
export const viewport: Viewport = { themeColor: "#0c0c0f", interactiveWidget: "resizes-content" };

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  url: site.url,
  jobTitle: site.role,
  worksFor: { "@type": "CollegeOrUniversity", name: "St. Anne College Lucena" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "St. Anne College Lucena" },
  sameAs: socials.map((s) => s.href),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${pixel.variable} ${mono.variable} ${roobert.variable}`} data-theme="dark" suppressHydrationWarning>
      <body>
        {/* sets the saved theme before the first paint */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("mark.theme");if(t==="light"||(t==="system"&&matchMedia("(prefers-color-scheme:light)").matches))document.documentElement.dataset.theme="light"}catch(e){}` }} />
        <a href="#main" className="mono fixed left-3 top-3 z-50 -translate-y-20 bg-ink px-3 py-2 text-bg focus:translate-y-0">Skip to content</a>
        <Community>
          <div aria-hidden className="dots pointer-events-none fixed right-0 top-0 -z-10 h-[320px] w-[420px] opacity-40 [mask-image:linear-gradient(225deg,#000,transparent_55%)]" />
          <div aria-hidden className="dots pointer-events-none fixed bottom-0 left-0 -z-10 h-[260px] w-[360px] opacity-35 [mask-image:linear-gradient(45deg,#000,transparent_55%)]" />
          <div className="mx-auto max-w-[908px] px-5 lg:grid lg:grid-cols-[168px_minmax(0,1fr)] lg:gap-[76px]">
            <Glide /><Rail />
            <main id="main" className="min-w-0">{children}</main>
          </div>
          <Chat />
          <Tour />
        </Community>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
        {process.env.VERCEL_ENV === "production" && (
          <>
            <Script src="https://www.googletagmanager.com/gtag/js?id=G-WCWCY1P4Q5" strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-WCWCY1P4Q5');`}</Script>
          </>
        )}
      </body>
    </html>
  );
}
