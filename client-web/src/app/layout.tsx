import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "WarnIce · Intelligent cold storage",
  description:
    "One platform to monitor your cold rooms, trace every batch and turn storage data into decisions that reduce losses.",
};

export const viewport: Viewport = {
  themeColor: "#0c1d3e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <Toaster position="bottom-right" toastOptions={{ style: { fontFamily: "var(--font-poppins)" } }} />
      </body>
    </html>
  );
}
