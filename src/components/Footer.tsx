import React from 'react';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BrandLogo } from './BrandLogo';

const SectionHeading: React.FC<{ title: string }> = ({ title }) => (
  <div className="mb-5">
    <h3 className="text-base font-bold text-white tracking-tight">{title}</h3>
    <div className="mt-2 h-[3px] w-8 rounded-full bg-[#22c55e]" />
  </div>
);

export const Footer: React.FC = () => {
  const { navigate, settings } = useApp();

  const socialItems = [
    {
      label: 'Facebook',
      href: settings.facebookUrl || '#',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.5v3h2.7V21h3.3z" />
        </svg>
      ),
    },
    {
      label: 'Instagram',
      href: settings.instagramUrl || '#',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-2" aria-hidden="true">
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.3" cy="6.7" r="0.8" className="fill-current stroke-none" />
        </svg>
      ),
    },
    {
      label: 'YouTube',
      href: settings.youtubeUrl || '#',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
        </svg>
      ),
    },
    {
      label: 'LinkedIn',
      href: settings.linkedinUrl || '#',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M6.9 8.9H4v9.6h2.9V8.9zM5.4 4.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zM20 13c0-2.7-1.4-4.3-3.7-4.3-1.5 0-2.4.8-2.8 1.5V8.9h-2.9v9.6h2.9v-5.1c0-1.3.7-2.1 1.8-2.1 1 0 1.6.7 1.6 2.1v5.1H20V13z" />
        </svg>
      ),
    },
  ];

  return (
    <footer className="bg-[#0d241b] text-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14 grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
        {/* Column 1: Logo, tagline, social icons */}
        <div className="col-span-2 lg:col-span-1">
          <button
            onClick={() => navigate('/')}
            className="mb-5 cursor-pointer block"
            aria-label="CarNhomes Home"
          >
            <BrandLogo variant="boxed" />
          </button>
          <p className="text-sm text-slate-300 leading-relaxed max-w-xs">
            CarNhomes is your trusted online marketplace for buying and selling cars, bikes, properties and automotive accessories in Bangladesh.
          </p>
          <div className="flex items-center gap-2.5 mt-6">
            {socialItems.map((item) => {
              const hasRealUrl = item.href && item.href !== '#';
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target={hasRealUrl ? '_blank' : undefined}
                  rel={hasRealUrl ? 'noopener noreferrer' : undefined}
                  onClick={hasRealUrl ? undefined : (e) => e.preventDefault()}
                  aria-label={item.label}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#159352] text-white flex items-center justify-center transition-colors"
                >
                  {item.icon}
                </a>
              );
            })}
          </div>
        </div>

        {/* Column 2: Quick Links */}
        <div>
          <SectionHeading title="Quick Links" />
          <ul className="space-y-2.5 text-sm text-slate-300">
            {[
              { label: 'Home', path: '/' },
              { label: 'Cars', path: '/cars' },
              { label: 'Bikes', path: '/bikes' },
              { label: 'Properties', path: '/properties' },
              { label: 'Accessories', path: '/accessories' },
              { label: 'Videos', path: '/videos' },
            ].map((item) => (
              <li key={item.path}>
                <button
                  onClick={() => navigate(item.path)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Explore Categories */}
        <div>
          <SectionHeading title="Explore Categories" />
          <ul className="space-y-2.5 text-sm text-slate-300">
            {[
              { label: 'Buy & Sell Cars', path: '/cars' },
              { label: 'Buy & Sell Bikes', path: '/bikes' },
              { label: 'Houses & Apartments', path: '/properties' },
              { label: 'Land & Plots', path: '/properties' },
              { label: 'Car Accessories', path: '/accessories' },
              { label: 'Bike Accessories', path: '/accessories' },
            ].map((item) => (
              <li key={item.label}>
                <button
                  onClick={() => navigate(item.path)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 4: Contact Us */}
        <div className="col-span-2 lg:col-span-1">
          <SectionHeading title="Contact Us" />
          <ul className="space-y-3.5 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#22c55e] shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                37 No. Bagichartek, Rampura, Dhaka, Bangladesh
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#22c55e] shrink-0" />
              {settings.contactEmail ? (
                <a
                  href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(settings.contactEmail)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={settings.contactEmail}
                  onClick={(e) => {
                    // On mobile/touch devices, prefer native mail app (mailto:)
                    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
                      e.preventDefault();
                      window.location.href = `mailto:${settings.contactEmail}`;
                    }
                  }}
                  className="hover:text-white break-all cursor-pointer"
                >
                  {settings.contactEmail}
                </a>
              ) : (
                <button onClick={() => navigate('/contact')} className="hover:text-white cursor-pointer">
                  Email Us
                </button>
              )}
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#22c55e] shrink-0" />
              {settings.contactPhone ? (
                <a href={`tel:${settings.contactPhone}`} className="hover:text-white tabular-nums">
                  {settings.contactPhone}
                </a>
              ) : (
                <button onClick={() => navigate('/contact')} className="hover:text-white cursor-pointer">
                  Contact Us
                </button>
              )}
            </li>
          </ul>
          <button
            onClick={() => navigate('/contact')}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#159352] hover:bg-[#19a85e] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            Get in Touch
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} <span className="text-[#43b878] font-medium">CarNhomes</span>. All Rights Reserved.
            {' '}· Developed by{' '}
            <a
              href="https://jronix-software-solutions.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white font-semibold hover:text-[#43b878] underline-offset-4 hover:underline transition-colors"
            >
              Jronix Software Solutions
            </a>
          </p>
          <div className="flex items-center gap-5">
            <button onClick={() => navigate('/privacy')} className="hover:text-white cursor-pointer">
              Privacy Policy
            </button>
            <button onClick={() => navigate('/contact')} className="hover:text-white cursor-pointer">
              Support
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
