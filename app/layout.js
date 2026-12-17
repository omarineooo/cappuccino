import './globals.css';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

export const metadata = {
  title: {
    default: 'JudgeCraft | ICPC practice, organized',
    template: '%s | JudgeCraft',
  },
  description:
    'Pick your level and a topic. Five Codeforces problems, easiest first, judged in the browser, with an Arabic explanation of every wrong answer.',
};

// Set the theme before the first paint so the page never flashes.
const themeScript = `
(function () {
  try {
    var saved = localStorage.getItem('icpc-theme');
    if (saved === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-page font-sans">
        <Navbar />

        <main className="relative">{children}</main>

        <footer className="mt-24 border-t border-line/70">
          <div className="container-page py-14">
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
              <div>
                <img
                  src="/logo-full.png"
                  alt="Cappuccino Development Team"
                  width="200"
                  height="132"
                  className="block h-auto w-[200px]"
                />
                <div className="lbl mt-4 text-muted">Code · Build · Innovate</div>
                <p className="reading mt-5 max-w-xs text-sm">
                  ICPC practice for students: problems ordered to your level, instant verdicts,
                  and an Arabic explanation of what went wrong.
                </p>
              </div>

              <div>
                <h4 className="lbl text-muted">Practice</h4>
                <ul className="mt-4 space-y-2 text-sm">
                  <li><Link href="/problems" className="transition-colors duration-150 hover:text-brand2">All problems</Link></li>
                  <li><Link href="/problems" className="transition-colors duration-150 hover:text-brand2">Pick your level</Link></li>
                  <li><Link href="/#how" className="transition-colors duration-150 hover:text-brand2">How it works</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="lbl text-muted">Account</h4>
                <ul className="mt-4 space-y-2 text-sm">
                  <li><Link href="/login" className="transition-colors duration-150 hover:text-brand2">Sign in</Link></li>
                  <li><Link href="/login" className="transition-colors duration-150 hover:text-brand2">Create account</Link></li>
                  <li><span className="text-muted">Telegram bot</span></li>
                </ul>
              </div>
            </div>

            <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-line/70 pt-5 text-[11px] text-muted sm:flex-row sm:items-center">
              <span className="lbl">© 2026 Cappuccino Development Team</span>
              <span className="lbl">Built for JudgeCraft 2026 · Cairo</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
