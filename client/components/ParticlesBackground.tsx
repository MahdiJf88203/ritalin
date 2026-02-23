import React from 'react';
import Particles, { initParticlesEngine } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';
import { useEffect, useState } from 'react';
import type { Engine } from '@tsparticles/engine';

const ParticlesBackground: React.FC = () => {
  const [init, setInit] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine: Engine) => {
      await loadSlim(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  if (!init) {
    return null;
  }

  return (
    <Particles
      id="tsparticles"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -20,
        pointerEvents: 'none',
      }}
      options={{
        background: {
          color: '#131122',
        },
        particles: {
          number: {
            value: 68,
            density: {
              enable: true,
            },
          },
          color: { value: ['#7fffd4', '#8c8efd', '#bcceff', '#46b6ec', '#ac79e7'] },
          shape: { type: 'circle' },
          opacity: {
            value: 0.42,
          },
          size: {
            value: 2.8,
          },
          move: {
            enable: true,
            speed: 0.75,
            direction: 'none',
            random: true,
            straight: false,
            outModes: {
              default: 'out',
            },
          },
          links: {
            enable: true,
            distance: 130,
            color: '#8c8efd',
            opacity: 0.14,
            width: 1,
          },
        },
        interactivity: {
          events: {
            onHover: { enable: true, mode: 'repulse' },
            onClick: { enable: true, mode: 'push' },
          },
          modes: {
            repulse: { distance: 90, duration: 0.45 },
            push: { quantity: 3 },
          },
        },
        detectRetina: true,
        fullScreen: { enable: false },
      }}
    />
  );
};

export default ParticlesBackground;
