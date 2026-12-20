import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";

import { SiteShell } from "@/components/site-shell/site-shell";
import { colorSchemeScript } from "@/lib/color-scheme";
import { translate } from "@/lib/locale/locale";
import { LocaleProvider } from "@/lib/locale/locale-provider";
import { getLocale } from "@/lib/locale/server-locale";
import { siteDescription, siteName, siteUrl, shareMetadata } from "@/lib/site";
import { tokensCss } from "@/lib/tokens";

import "./globals.css";
import "./publication.css";

// `next/font` downloads these at build time and serves them from this origin, so the
// no-outbound-requests policy still holds (`docs/adr/0005-no-outbound-requests.md`).
const geistSans = Geist({ display: "swap", subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const name = translate(locale, siteName);
  const description = translate(locale, siteDescription);
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: name,
      template: `%s | ${name}`,
    },
    description,
    ...shareMetadata(name, description, locale),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    /*
     * `suppressHydrationWarning` silences the attribute mismatches the pre-paint
     * scripts write on `<html>` (`apps/web/docs/design/colour.md`,
     * `apps/web/docs/design/layout.md`).
     */
    <html
      className={`${geistSans.variable} ${geistMono.variable}`}
      lang={locale}
      suppressHydrationWarning
    >
      <head>
        {/*
         * The colour scheme is decided before the first paint, and by exactly one
         * mechanism: this script reads the stored preference (or, with none, the
         * operating system's — the only thing readable before a paint) and writes one
         * attribute, which the stylesheet's `dark` variant and this site's tokens are
         * both defined against (`apps/web/docs/design/colour.md`); the policy itself is
         * `apps/web/src/lib/color-scheme.ts`.
         */}
        <script dangerouslySetInnerHTML={{ __html: colorSchemeScript() }} />
        {/*
         * The site's values, published server-side from the single source in
         * `apps/web/src/lib/tokens.ts` so the properties are in the document before
         * anything paints (`apps/web/docs/design/colour.md`).
         */}
        <style dangerouslySetInnerHTML={{ __html: tokensCss() }} />
      </head>
      <body>
        {/*
         * `data-slot` is an anchor, not a style and not behaviour: it names the region
         * so `apps/web/scripts/ui-fingerprint.mjs` can address this page by an attribute
         * of ours rather than by the component layer's classes
         * (`apps/web/docs/design/components.md`).
         */}
        <LocaleProvider initialLocale={locale}>
          <SiteShell>{children}</SiteShell>
        </LocaleProvider>
      </body>
    </html>
  );
}
