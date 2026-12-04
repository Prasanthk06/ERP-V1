export const HERO_CONFIG = {
  brand: {
    name: 'Lin & S Corporation',
    year: '© 2026',
    eyebrow: 'DIRECT TECHNICAL SUPPORT • DIAGNOSIS-FIRST BILLING',
    infoLines: [
      'Live engineer troubleshooting for enterprise printers, servers, and office Wi-Fi networks.',
      'Connect via voice, screen sharing, or authorized remote assistance with zero upfront payment.',
    ],
  },
  headline: {
    firstLine: 'Innovative',
    secondAccent: 'Digital',
    secondPrimary: 'Solutions',
  },
  navigation: [
    { id: 'home', label: 'Home', href: '/#home' },
    { id: 'about', label: 'About Us', href: '/#about' },
    { id: 'services', label: 'Services', href: '/#services' },
    { id: 'how-it-works', label: 'Our Process', href: '/#how-it-works' },
    { id: 'contact', label: 'Contact', href: '/#contact' },
  ],
  colors: {
    primaryBg: '#030303',
    secondaryBg: '#090B10',
    darkGlass: '#16171B',
    primaryText: '#F5F5F5',
    secondaryText: '#A3A3A3',
    electricBlue: '#2855FF',
    metallicBlue: '#244DD8',
    deepBlue: '#10235F',
    chromeHighlight: '#C9E0FF',
    gridLine: 'rgba(255, 255, 255, 0.08)',
    glassBorder: 'rgba(255, 255, 255, 0.12)',
  },
} as const;
