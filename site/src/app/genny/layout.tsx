import type { Metadata, Viewport } from "next";
import "./genny.css";

export const metadata: Metadata = {
  // The root layout's metadataBase already ends in /my-website, and Next
  // prepends the basePath again — use the bare origin here to avoid
  // a broken /my-website/my-website/... preview image URL.
  metadataBase: new URL("https://godwinokronipa.github.io"),
  title: "Merry Christmas, Eugenia",
  description: "A special Christmas gift for Eugenia.",
  robots: {
    index: false,
    follow: false,
  },
  // Overrides the portfolio's link preview so WhatsApp / iMessage show a
  // teaser instead of the main site card (without spoiling the message).
  openGraph: {
    title: "A little something for you, Eugenia 🎁",
    description: "Open it when you have a quiet moment. Sound on.",
    type: "website",
    siteName: "A Christmas Wish",
  },
  twitter: {
    card: "summary_large_image",
    title: "A little something for you, Eugenia 🎁",
    description: "Open it when you have a quiet moment. Sound on.",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function GennyLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="genny-root" data-isolated-route="genny">
      {children}
    </div>
  );
}
