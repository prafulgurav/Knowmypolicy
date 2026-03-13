import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "ChatbotQA Pro — AI Chatbot Testing Platform",
  description: "Intelligently test AI chatbot interfaces with scenario generation, multi-turn context testing, OTP HITL flows, and LLM-as-Judge evaluation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#0f1117] min-h-screen font-sans">
        <StoreProvider>
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
