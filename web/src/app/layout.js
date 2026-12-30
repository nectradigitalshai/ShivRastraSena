import './globals.css';
import { AppProvider } from '@/lib/context';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AutoTranslator from '@/components/AutoTranslator';

export const metadata = {
  title: 'Shiv Rashtra Sena — Digital Organization Management System',
  description: 'ONE ORGANIZATION – ONE DIGITAL PLATFORM. Official Website, Member Portal & Central Admin Panel.',
  icons: { icon: '/logo.webp' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#4A0B13',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col" suppressHydrationWarning>
        <AppProvider>
          <AutoTranslator />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
