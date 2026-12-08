import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TA Feedback",
  description: "Anonymous feedback for the teaching assistants of Sections C, D, and E.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
