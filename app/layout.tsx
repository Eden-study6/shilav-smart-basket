import type { Metadata } from 'next';
import { Assistant } from 'next/font/google';
import './globals.css';

/** Assistant is one of the fonts the Shilav store itself declares, and is openly licensed. */
const assistant = Assistant({
  variable: '--font-assistant',
  subsets: ['hebrew', 'latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'הסל החכם | הדגמה עם מוצרי שילב',
  description:
    'סל מותאם אישית לתינוק שלך – לפי שלב ההתפתחות, המידה הנוכחית והעונה. הדגמה פנימית, לא האתר הרשמי של שילב.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    /*
     * suppressHydrationWarning: browser extensions (translators, password
     * managers) inject attributes and nodes into <html>/<body> before React
     * hydrates, which React reports as a hydration mismatch even though the
     * app's own markup matches. This silences that class of noise; it does not
     * hide mismatches inside our components.
     */
    <html
      lang="he"
      dir="rtl"
      className={`${assistant.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-white text-ink font-sans"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
