import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

export default function NotFound() {
  return (
    <main className="grain relative flex min-h-[100svh] flex-col items-center justify-center bg-night px-6 text-center text-crema">
      <LogoMark className="h-16 w-auto text-crema" />
      <h1 className="display mt-8 text-5xl">This page does not exist</h1>
      <p className="mt-3 text-crema/70" lang="ar" dir="rtl">
        الصفحة دي مش موجودة
      </p>
      <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-[10px] bg-crema px-5 font-semibold text-espresso transition-colors hover:bg-white">
        Go home
      </Link>
    </main>
  );
}
