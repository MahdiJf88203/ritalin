import { useEffect, useRef } from 'react';

interface AnimatedBackgroundProps {
  className?: string;
}

export default function AnimatedBackground({ className = '' }: AnimatedBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Particles configuration
    const particles: Array<{
      x: number;
      y: number;
      radius: number;
      vx: number;
      vy: number;
      opacity: number;
      color: { r: number; g: number; b: number };
      glowIntensity: number;
    }> = [];

    const particleCount = 80;

    // Color palette for dark theme
    const colors = [
      { r: 99, g: 102, b: 241 },   // Indigo
      { r: 139, g: 92, b: 246 },   // Purple
      { r: 59, g: 130, b: 246 },   // Blue
      { r: 236, g: 72, b: 153 },   // Pink
      { r: 34, g: 197, b: 94 },    // Green
    ];

    // Create particles with varied properties
    for (let i = 0; i < particleCount; i++) {
      const color = colors[Math.floor(Math.random() * colors.length)];
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 4 + 1.5,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        opacity: Math.random() * 0.6 + 0.3,
        color: { r: color.r, g: color.g, b: color.b },
        glowIntensity: Math.random() * 0.5 + 0.5,
      });
    }

    let time = 0;

    const animate = () => {
      time += 0.008;
      
      // Clear canvas with dark base
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw animated radial gradient background
      const centerX = canvas.width / 2 + Math.sin(time * 0.3) * 100;
      const centerY = canvas.height / 2 + Math.cos(time * 0.3) * 100;
      
      const gradient1 = ctx.createRadialGradient(
        centerX, centerY, 0,
        centerX, centerY, canvas.width * 0.8
      );
      
      const hue1 = (time * 20 + 220) % 360;
      const hue2 = (time * 20 + 280) % 360;
      
      gradient1.addColorStop(0, `hsla(${hue1}, 60%, 25%, 0.6)`);
      gradient1.addColorStop(0.5, `hsla(${hue2}, 60%, 20%, 0.4)`);
      gradient1.addColorStop(1, 'hsla(240, 50%, 10%, 0.8)');
      
      ctx.fillStyle = gradient1;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Second animated gradient for more depth
      const centerX2 = canvas.width / 2 - Math.cos(time * 0.2) * 150;
      const centerY2 = canvas.height / 2 - Math.sin(time * 0.2) * 150;
      
      const gradient2 = ctx.createRadialGradient(
        centerX2, centerY2, 0,
        centerX2, centerY2, canvas.width * 0.6
      );
      
      const hue3 = (time * 25 + 300) % 360;
      
      gradient2.addColorStop(0, `hsla(${hue3}, 70%, 30%, 0.5)`);
      gradient2.addColorStop(1, 'transparent');
      
      ctx.fillStyle = gradient2;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Update and draw particles with glow effect
      particles.forEach((particle, index) => {
        // Update position with slight wave motion
        particle.x += particle.vx + Math.sin(time * 2 + index) * 0.2;
        particle.y += particle.vy + Math.cos(time * 2 + index) * 0.2;

        // Bounce off edges
        if (particle.x < 0 || particle.x > canvas.width) {
          particle.vx *= -1;
          particle.x = Math.max(0, Math.min(canvas.width, particle.x));
        }
        if (particle.y < 0 || particle.y > canvas.height) {
          particle.vy *= -1;
          particle.y = Math.max(0, Math.min(canvas.height, particle.y));
        }

        // Keep particles in bounds
        particle.x = Math.max(0, Math.min(canvas.width, particle.x));
        particle.y = Math.max(0, Math.min(canvas.height, particle.y));

        // Animated opacity
        const pulseOpacity = particle.opacity * (0.8 + Math.sin(time * 3 + index) * 0.2);

        // Helper function to create rgba color
        const rgba = (r: number, g: number, b: number, a: number) => 
          `rgba(${r}, ${g}, ${b}, ${a})`;

        // Draw glow effect
        const glowGradient = ctx.createRadialGradient(
          particle.x, particle.y, 0,
          particle.x, particle.y, particle.radius * 4
        );
        glowGradient.addColorStop(0, rgba(particle.color.r, particle.color.g, particle.color.b, pulseOpacity));
        glowGradient.addColorStop(0.5, rgba(particle.color.r, particle.color.g, particle.color.b, pulseOpacity * 0.3));
        glowGradient.addColorStop(1, 'transparent');

        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius * 4, 0, Math.PI * 2);
        ctx.fill();

        // Draw particle core
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fillStyle = rgba(particle.color.r, particle.color.g, particle.color.b, pulseOpacity);
        ctx.fill();

        // Draw connections between nearby particles with animated colors
        particles.slice(index + 1).forEach((otherParticle) => {
          const dx = particle.x - otherParticle.x;
          const dy = particle.y - otherParticle.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < 200) {
            const opacity = (0.15 * (1 - distance / 200)) * (0.7 + Math.sin(time * 2) * 0.3);
            
            // Helper function to create rgba color
            const rgba = (r: number, g: number, b: number, a: number) => 
              `rgba(${r}, ${g}, ${b}, ${a})`;
            
            // Create gradient line
            const lineGradient = ctx.createLinearGradient(
              particle.x, particle.y,
              otherParticle.x, otherParticle.y
            );
            
            lineGradient.addColorStop(0, rgba(particle.color.r, particle.color.g, particle.color.b, opacity));
            lineGradient.addColorStop(1, rgba(otherParticle.color.r, otherParticle.color.g, otherParticle.color.b, opacity));
            
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(otherParticle.x, otherParticle.y);
            ctx.strokeStyle = lineGradient;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        });
      });

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className={`fixed inset-0 -z-10 ${className}`}
        style={{ width: '100%', height: '100%' }}
      />
      {/* Additional dark overlay for smoother blend */}
      <div className="fixed inset-0 -z-10 bg-gradient-to-br from-slate-950/40 via-purple-950/30 to-indigo-950/40" />
    </>
  );
}
