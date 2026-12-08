import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'SpendWise AI — Personal Finance Analytics',
  description:
    'Persona-aware personal finance analytics dashboard in INR (₹) for students and salaried employees.',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('spendwise-theme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-slate-50 text-slate-900 transition-colors dark:bg-[#09090B] dark:text-zinc-50">
        {children}
      </body>
    </html>
  );
}

