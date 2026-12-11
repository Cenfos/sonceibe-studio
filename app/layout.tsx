import './globals.css';
import '@fontsource/comic-neue/latin-700.css';
import '@fontsource/comic-neue/latin-400.css';
import '@fontsource/comic-neue/latin-400-italic.css';
import '@fontsource/comic-neue/latin-700-italic.css';
import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/uncial-antiqua/latin-400.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import { EmailSessionBridge } from '@/components/email-session-bridge';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://sonceibe-studio.vercel.app'),
  title: 'SonCeibe Studio',
  applicationName: 'SonCeibe Studio',
  description: 'Crea vídeos musicales con letras, fotografías, animaciones y efectos desde tu navegador.',
  openGraph: {
    title: 'SonCeibe Studio',
    description: 'Crea vídeos musicales con letras, fotografías, animaciones y efectos desde tu navegador.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className={inter.className}>
        <EmailSessionBridge />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
