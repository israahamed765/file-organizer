import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { DecisionProvider } from "@/context/DecisionContext";
import { Navbar } from "@/components/layout/Navbar";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI Decision Engine",
  description: "Intelligent decision engine that knows when to act and when to ask for confirmation",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>
        <DecisionProvider>
          <Navbar />
          <main>{children}</main>
        </DecisionProvider>
      </body>
    </html>
  );
}
