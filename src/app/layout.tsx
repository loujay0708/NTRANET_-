import type { Metadata } from "next";
import { Geist_Mono, Montserrat, Noto_Sans_KR } from "next/font/google";
import { NavigationFeedback } from "@/components/navigation-feedback";
import "./globals.css";

const ncsSans = Noto_Sans_KR({
  variable: "--font-ncs-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

const ncsDisplay = Montserrat({
  variable: "--font-ncs-display",
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
});

const geistMono = Geist_Mono({
  variable: "--font-ncs-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NTRANET | Next Challenge School",
  description: "Secure intranet workspace for Next Challenge School operations.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${ncsSans.variable} ${ncsDisplay.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <NavigationFeedback />
        {children}
      </body>
    </html>
  );
}
