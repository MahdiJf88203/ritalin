import { ReactNode } from 'react';
import { useRouter } from 'next/router';
import { removeAuthToken } from '@/lib/auth';
import DynamicBackground from './DynamicBackground';
// import ParticlesBackground from './ParticlesBackground';
// import DreamyBackground from './DreamyBackground';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen relative dark">
      <DynamicBackground />
      {/* <ParticlesBackground /> */}
      {/* <DreamyBackground theme="dark" /> */}
      <main className="relative z-10">{children}</main>
    </div>
  );
}

