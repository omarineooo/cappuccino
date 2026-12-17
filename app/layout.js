import './globals.css';
import Navbar from '@/components/Navbar';

export const metadata = {
  title: {
    default: 'JudgeCraft | مدرّب مسائل ICPC',
    template: '%s | JudgeCraft',
  },
  description:
    'اختار مستواك وموضوعك، خد مسائل ICPC مرتبة من الأسهل للأصعب، اكتب الكود في المتصفح، واعرف غلطت فين بالعربي.',
};

// بنحط الثيم قبل أول رسم عشان الصفحة ما ترمشش أبيض
const themeScript = `
(function () {
  try {
    var saved = localStorage.getItem('icpc-theme');
    if (saved === 'light') document.documentElement.classList.remove('dark');
    else document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/20 blur-[120px]" />
          <div className="absolute top-1/3 left-[-12%] h-[26rem] w-[26rem] rounded-full bg-brand2/15 blur-[130px]" />
          <div className="absolute inset-0 bg-grid opacity-[0.35]" />
        </div>

        <Navbar />

        <main className="relative">{children}</main>

        <footer className="mt-24 border-t border-line/70">
          <div className="container-page flex flex-col items-center justify-between gap-3 py-8 text-xs text-muted sm:flex-row">
            <p>JudgeCraft · مدرّب مسائل ICPC للطلبة</p>
            <p className="flex items-center gap-2">
              <span>مبني بـ Next.js وTailwind</span>
              <span className="text-line">·</span>
              <span>الحكم على Judge0</span>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
