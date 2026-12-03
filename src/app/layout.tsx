import type { Metadata } from "next";
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Giveaway Picker — Filter Komentar & Cek Follow 5 Akun IG",
  description:
    "Alat bantu penyaring peserta giveaway Instagram: validasi minimal 5 tag unik, hapus duplikat komentar, cek follow 5 akun otomatis/manual, dan undi pemenang.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-[100dvh] flex flex-col bg-[#FFFBF2] text-[#0C356A] selection:bg-[#FFC436]/45 selection:text-[#0C356A]">
        {children}
      </body>
    </html>
  );
}
