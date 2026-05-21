import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "TEMANI - AI Companion",
  description: "AI companion untuk membantu orang tua tetap aman di dunia digital.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} antialiased h-full`}>
      <body className="min-h-[100dvh] flex items-center justify-center p-4 md:p-8 lg:p-[5vh] overflow-x-hidden relative bg-slate-200">
        {/* Background Decorative Elements */}
        <div className="fixed top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-blue-200/40 blur-[100px] -z-10" />
        <div className="fixed bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-indigo-50/50 blur-[120px] -z-10" />
        {children}
      </body>
    </html>
  );
}
