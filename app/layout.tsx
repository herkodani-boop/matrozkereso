import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/components/auth-provider'
import { ErrorReporter } from '@/components/error-reporter'
import { AppRefreshBoundary, NativeAppBridge } from '@/components/native-app-bridge'
import { PushBridge } from '@/components/push-bridge'
import { ProfileCompletionGate } from '@/components/profile-completion-gate'
import { SiteAnalytics } from '@/components/site-analytics'
import { SiteNavbar } from '@/components/site-navbar'
import { TranslateGuard } from '@/components/translate-guard'
import { getAppBaseUrl } from '@/lib/email-html'
import { NATIVE_APP_SCRIPT } from '@/lib/native-app'
import { baseOpenGraph, facebookAppId, shareImage, shareTitle, siteDescription } from '@/lib/share-metadata'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  // A megosztási kép abszolút címéhez kell; élesben mindig a www-s cím.
  metadataBase: new URL(getAppBaseUrl()),
  title: 'Matrózkereső – Találd meg a csapatod',
  description: siteDescription,
  // A teszt (Vercel Preview) és a helyi változat ne kerüljön a keresőkbe, csak az éles oldal.
  robots: process.env.VERCEL_ENV === 'production' ? undefined : { index: false, follow: false },
  // Facebook, Messenger, WhatsApp és társaik előnézete: a balatoni fotó a címmel (lib/share-metadata.ts). A kanonikus
  // címmel rendelkező lapok ezt bővítik az og:url-lel.
  openGraph: baseOpenGraph,
  facebook: { appId: facebookAppId },
  twitter: {
    card: 'summary_large_image',
    title: shareTitle,
    description: siteDescription,
    images: [shareImage.url],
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
  // A lap a képernyő széléig ér (notch, óra, home-csík alá is), a helyüket az env(safe-area-inset-*) értékekkel
  // hagyjuk ki (app/globals.css, fejléc). A telefonos alkalmazásnak ez kell; az iPhone webnézete az utólag,
  // szkripttel beírt viewport-fit-et nem vette át. Böngészőben, ahol nincs ilyen sáv, az értékek 0-k.
  viewportFit: 'cover',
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
    // suppressHydrationWarning: a telefonos alkalmazásban a fenti szkript data-native-app attribútumot tesz a <html>-re.
    <html lang="hu" className={`${geistSans.variable} ${geistMono.variable} bg-background`} suppressHydrationWarning>
      <head>
        {/* Az app felismerése a rajzolás előtt (lib/native-app.ts). */}
        <script dangerouslySetInnerHTML={{ __html: NATIVE_APP_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <TranslateGuard />
        <NativeAppBridge />
        <PushBridge />
        <AuthProvider>
          <SiteNavbar />
          <ProfileCompletionGate />
          <AppRefreshBoundary>{children}</AppRefreshBoundary>
        </AuthProvider>
        {process.env.NODE_ENV === 'production' && <SiteAnalytics />}
        {process.env.NODE_ENV === 'production' && <ErrorReporter />}
      </body>
    </html>
  )
}
