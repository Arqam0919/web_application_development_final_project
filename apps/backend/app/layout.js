import "./globals.css";

export const metadata = {
  title: "GharShield API",
  description: "The GharShield homeowner assistance platform API."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
