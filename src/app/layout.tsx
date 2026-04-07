import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'CertiGen - Bulk Certificate Generator',
  description: 'Easily generate thousands of certificates from a single template and an Excel file.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />

        {/* ── Group 1: Professional · Geometric / Modern · Classic / Timeless ── */}
        <link
          href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Inter:wght@400;500;600;700&family=Open+Sans:wght@400;500;600;700&family=Lato:wght@400;700&family=Source+Sans+3:wght@400;600;700&family=Work+Sans:wght@400;500;600;700&family=DM+Sans:wght@400;500;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Barlow:wght@400;500;600;700&family=Outfit:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700&family=Urbanist:wght@400;500;600;700&family=Figtree:wght@400;500;600;700&family=Montserrat:wght@400;500;600;700;800;900&family=Poppins:wght@400;500;600;700;800;900&family=Raleway:wght@400;500;600;700&family=Nunito:wght@400;500;600;700&family=Nunito+Sans:wght@400;600;700&family=Josefin+Sans:wght@400;600;700&family=Space+Grotesk:wght@400;500;600;700&family=Syne:wght@400;500;600;700&family=Quicksand:wght@400;500;600;700&family=Comfortaa:wght@400;500;600;700&family=Varela+Round&family=Libre+Caslon+Text:wght@400;700&family=Philosopher:wght@400;700&family=Alegreya:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Neuton:wght@400;700&family=Volkhov:wght@400;700&family=Vidaloka&display=swap"
          rel="stylesheet"
        />

        {/* ── Group 2: Elegant / Serif · Handwriting / Script · Decorative / Display ── */}
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Merriweather:wght@400;700&family=EB+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Libre+Baskerville:wght@400;700&family=Crimson+Text:wght@400;600;700&family=Spectral:wght@400;500;600;700&family=Bodoni+Moda:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Fraunces:wght@400;500;600;700&family=Cardo:wght@400;700&family=Great+Vibes&family=Dancing+Script:wght@400;500;600;700&family=Sacramento&family=Allura&family=Alex+Brush&family=Pinyon+Script&family=Satisfy&family=Parisienne&family=Tangerine:wght@400;700&family=Kaushan+Script&family=Mr+Dafoe&family=Hurricane&family=Italianno&family=Cinzel:wght@400;500;600;700;800;900&family=Bebas+Neue&family=Oswald:wght@400;500;600;700&family=Abril+Fatface&family=Lobster&family=Pacifico&family=Permanent+Marker&family=Alfa+Slab+One&family=Black+Ops+One&family=Exo+2:wght@400;500;600;700&family=Orbitron:wght@400;500;600;700&family=Righteous&family=Russo+One&family=Teko:wght@400;500;600;700&family=Special+Elite&family=Rye&family=Creepster&family=Metal+Mania&family=Rubik+Dirt&family=Rubik+Glitch&family=Cabin+Sketch:wght@400;700&family=Boogaloo&family=Kranky&family=Finger+Paint&family=Indie+Flower&family=Architects+Daughter&family=Rock+Salt&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
