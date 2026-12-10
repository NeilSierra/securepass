import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { VaultProvider } from '@/context/VaultContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Navbar } from '@/components/Navbar';
import { ServiceStatusBanner } from '@/components/ServiceStatusBanner';
import { NotificationToast } from '@/components/NotificationToast';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { DotMatrixBackground } from '@/components/DotMatrixBackground';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SecurePass — Encrypted Vault & Breach Auditor',
  description:
    'Encrypted local password vault with zero-knowledge HaveIBeenPwned k-Anonymity breach detection and Google Safe Browsing v4 URL threat analysis.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SecurePass',
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('securepass-theme');
    var mode = saved === 'dark' ? 'dark' : 'light';
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(mode);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-brand="next"
      data-brand-page="next"
      className={`light ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-background text-text-primary antialiased">
        <ErrorBoundary>
          <VaultProvider>
            <DotMatrixBackground />
            <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-screen-2xl flex-col lg:flex-row lg:border-x lg:border-border">
              <Navbar />
              <div className="flex min-w-0 flex-1 flex-col">
                <ServiceStatusBanner />
                <main className="mx-auto flex w-full min-w-0 max-w-[800px] flex-1 flex-col">
                  {children}
                </main>
              </div>
            </div>
            <NotificationToast />
            <ServiceWorkerRegister />
          </VaultProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
