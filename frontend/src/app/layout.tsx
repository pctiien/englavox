import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/features/auth";
import { QueryProvider } from "@/shared/api/query";
import { ThemeProvider } from "@/shared/theme/theme";
import { ToastProvider } from "@/shared/ui/ToastProvider";

export const metadata: Metadata = {
  applicationName: "EnglaVox",
  title: {
    default: "EnglaVox — AI English Speaking & Pronunciation",
    template: "%s · EnglaVox",
  },
  description:
    "EnglaVox — luyện nói tiếng Anh và IELTS Speaking với AI. Sửa từng âm sai, gợi ý trọng âm IPA và câu mẫu.",
  icons: {
    icon: [{ url: "/brand/logo.png", type: "image/png" }],
    shortcut: "/brand/logo.png",
    apple: "/brand/logo.png",
  },
  openGraph: {
    title: "EnglaVox — AI English Speaking & Pronunciation",
    description:
      "Luyện nói tiếng Anh và IELTS Speaking với AI. Sửa từng âm sai, gợi ý trọng âm IPA và câu mẫu.",
    siteName: "EnglaVox",
    type: "website",
    images: [{ url: "/brand/logo.png" }],
  },
  twitter: {
    card: "summary",
    title: "EnglaVox — AI English Speaking & Pronunciation",
    description:
      "Luyện nói tiếng Anh và IELTS Speaking với AI. Sửa từng âm sai, gợi ý trọng âm IPA và câu mẫu.",
  },
};

// Applies the stored theme before hydration so the page never flashes white.
const themeInit = `(() => {
  try {
    const saved = localStorage.getItem('theme');
    const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {}
})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <ThemeProvider>
          <QueryProvider>
            <AuthProvider>
              <ToastProvider>{children}</ToastProvider>
            </AuthProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
