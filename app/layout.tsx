import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/components/auth-provider'
import { ErrorReporter } from '@/components/error-reporter'
import { ProfileCompletionGate } from '@/components/profile-completion-gate'
import { SiteAnalytics } from '@/components/site-analytics'
import { SiteNavbar } from '@/components/site-navbar'
import { TranslateGuard } from '@/components/translate-guard'
import { getAppBaseUrl } from '@/lib/email-html'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const shareTitle = 'Matrózkereső – vitorlás csapatok és szabad helyek a Balatonon'
const siteDescription =
  'Nagyhajós vitorlázás: szervezd a csapatodat, kövesd, ki jön a következő versenyre, vagy találj szabad helyet egy hajón. Kezdőként is.'

export const metadata: Metadata = {
  // A megosztási kép abszolút címéhez kell; élesben mindig a www-s cím.
  metadataBase: new URL(getAppBaseUrl()),
  title: 'Matrózkereső – Találd meg a csapatod',
  description: siteDescription,
  // A teszt (Vercel Preview) és a helyi változat ne kerüljön a keresőkbe, csak az éles oldal.
  robots: process.env.VERCEL_ENV === 'production' ? undefined : { index: false, follow: false },
  // Facebook, Messenger, WhatsApp és társaik előnézete: a balatoni fotó a címmel.
  openGraph: {
    type: 'website',
    locale: 'hu_HU',
    siteName: 'Matrózkereső',
    // A kép már mondja a "Találd meg a csapatod"-ot; a link címe kiegészíti, nem ismétli.
    title: shareTitle,
    description: siteDescription,
    // A ?v= a Facebook képgyorsítótára miatt: a kép cseréjekor növelni kell.
    images: [{ url: '/og-image.jpg?v=3', width: 1200, height: 630, alt: 'Vitorlás versenyhajók a Balatonon, Tihany előtt' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: shareTitle,
    description: siteDescription,
    images: ['/og-image.jpg?v=3'],
  },
  // A ?v= a böngészők favicon-gyorsítótára miatt: a logó cseréjekor növelni kell.
  icons: {
    icon: [
      {
        url: '/logo-mark.svg?v=2',
        type: 'image/svg+xml',
      },
      {
        url: '/logo-mark.png?v=2',
        type: 'image/png',
      },
    ],
    // Kitöltött négyzet: az iPhone maga kerekíti, az átlátszó sarok feketén látszana.
    apple: '/apple-touch-icon.png?v=3',
  },
  // A kezdőképernyőre téve alkalmazásként nyílik meg (a manifest az app/manifest.ts-ben).
  applicationName: 'Matrózkereső',
  appleWebApp: { capable: true, title: 'Matrózkereső', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="hu" className={`${geistSans.variable} ${geistMono.variable} bg-background`}>
      <body className="font-sans antialiased">
        <TranslateGuard />
        <AuthProvider>
          <SiteNavbar />
          <ProfileCompletionGate />
          {children}
        </AuthProvider>
        {process.env.NODE_ENV === 'production' && <SiteAnalytics />}
        {process.env.NODE_ENV === 'production' && <ErrorReporter />}
      </body>
    </html>
  )
}
