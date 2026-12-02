import type { Metadata } from "next";
import {
  DM_Sans,
  Hind,
  Hind_Vadodara,
  IBM_Plex_Mono,
} from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { AppThemeSync } from "@/components/app-preferences";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const hind = Hind({
  variable: "--font-hind",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const hindVadodara = Hind_Vadodara({
  variable: "--font-hind-vadodara",
  subsets: ["gujarati", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "ProjectPlanner | Your project workspace",
  description: "Turn promising ideas into well-planned projects.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${ibmPlexMono.variable} ${hind.variable} ${hindVadodara.variable}`}
      data-theme="system"
    >
      <body>
        <ClerkProvider>
          <AppThemeSync />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
