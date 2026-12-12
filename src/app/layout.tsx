import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RekaCitra · Hilangkan awan dari citra satelitmu",
  description: "Bersihkan citra satelit berawan dengan bantuan citra radar dari lokasi yang sama.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="id"><body>{children}</body></html>;
}
