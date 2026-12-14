import '@/styles/globals.css';
import QueryProvider from '@/providers/QueryProvider';
import { AuthProvider } from '@/providers/AuthProvider';

export const metadata = {
  metadataBase: new URL('https://codetoscale.dev'),
  title: 'Code to Scale — System Design Studio',
  description: 'Interactive System Design learning platform by Code to Scale: 20 modules, 159 visual lessons, 6 real-world case studies, capacity estimator, mock interview & 3D lab.',
  openGraph: {
    title: 'Code to Scale — Interactive System Design Studio',
    description: 'Master System Design visually with 159 interactive isometric lessons, 6 FAANG case studies, capacity estimator & 3D architecture lab.',
    images: ['/logo.jpg'],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Code to Scale — System Design Studio',
    description: '159 interactive System Design lessons, 6 FAANG case studies & 3D architecture lab.',
    images: ['/logo.jpg'],
  },
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png', sizes: '64x64' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/logo.jpg',
  },
};

export default function Layout({ children }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@600;700&family=JetBrains+Mono:wght@500;600;700;800&family=Lato:ital,wght@0,400;0,700;0,900;1,400&family=Poppins:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('sd-theme');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light');}catch(e){}`,
          }}
        />
      </head>
      <body>
        <QueryProvider>
          <AuthProvider>{children}</AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
