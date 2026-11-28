import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import { getSettings } from '@/lib/data/public';
import { themeStyle } from '@/lib/theme';
import { publicEnv } from '@/lib/env';
import './globals.css';

const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500'], style: ['normal', 'italic'], variable: '--font-cormorant', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-manrope', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(publicEnv.siteUrl),
    title: { default: s.seo.default_title, template: s.seo.title_template || `%s · ${s.brand.name}` },
    description: s.seo.description,
    applicationName: s.brand.name,
    openGraph: { siteName: s.brand.name, type: 'website', locale: 'en_IN', images: s.seo.og_image_url ? [s.seo.og_image_url] : undefined },
    twitter: { card: 'summary_large_image' },
    verification: s.seo.search_console_verification ? { google: s.seo.search_console_verification } : undefined,
    icons: { icon: '/icon.svg' },
  };
}

export const viewport: Viewport = { themeColor: '#20211F', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const ga = /^G-[A-Z0-9]+$/.test(s.seo.google_analytics_id || '') ? s.seo.google_analytics_id : null;
  return (
    <html lang="en" className={`${cormorant.variable} ${manrope.variable}`} style={themeStyle(s.theme)}>
      <body>
        {children}
        {ga && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}',{anonymize_ip:true});`}</Script>
          </>
        )}
      </body>
    </html>
  );
}
