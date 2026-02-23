import { useEffect, useRef } from 'react';

export default function DynamicBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const setSize = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    setSize();
    window.addEventListener('resize', setSize);

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    // Particle system
    class Particle {
      x: number;
      y: number;
      size: number;
      speedX: number;
      speedY: number;
      color: string;
      opacity: number;
      life: number;
      maxLife: number;

      constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 3 + 1;
        this.speedX = (Math.random() - 0.5) * 2;
        this.speedY = (Math.random() - 0.5) * 2;
        const colors = ['#4F46E5', '#7C3AED', '#EC4899', '#3B82F6', '#10B981', '#F59E0B'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
        this.opacity = Math.random() * 0.5 + 0.3;
        this.maxLife = Math.random() * 100 + 100;
        this.life = this.maxLife;
      }

      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life--;
        this.opacity = (this.life / this.maxLife) * 0.8;
      }

      draw(ctx: CanvasRenderingContext2D) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Wave effect
    class Wave {
      y: number;
      length: number;
      amplitude: number;
      frequency: number;
      speed: number;
      offset: number;
      color: string;
      opacity: number;

      constructor(y: number, color: string, opacity: number, width: number) {
        this.y = y;
        this.length = width;
        this.amplitude = Math.random() * 30 + 20;
        this.frequency = Math.random() * 0.01 + 0.005;
        this.speed = Math.random() * 0.02 + 0.01;
        this.offset = Math.random() * Math.PI * 2;
        this.color = color;
        this.opacity = opacity;
      }

      update() {
        this.offset += this.speed;
      }

      draw(ctx: CanvasRenderingContext2D, width: number) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        
        for (let x = 0; x < width; x++) {
          const y = this.y + Math.sin(x * this.frequency + this.offset) * this.amplitude;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        
        ctx.stroke();
        ctx.restore();
      }
    }

    // Orb/Sphere effect
    class Orb {
      x: number;
      y: number;
      radius: number;
      vx: number;
      vy: number;
      color: string;
      pulseSpeed: number;
      pulsePhase: number;

      constructor(width: number, height: number) {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.radius = Math.random() * 100 + 50;
        this.vx = (Math.random() - 0.5) * 0.5;
        this.vy = (Math.random() - 0.5) * 0.5;
        const colors = ['#4F46E5', '#7C3AED', '#EC4899', '#3B82F6', '#10B981'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
        this.pulseSpeed = Math.random() * 0.02 + 0.01;
        this.pulsePhase = Math.random() * Math.PI * 2;
      }

      update(width: number, height: number) {
        this.x += this.vx;
        this.y += this.vy;
        this.pulsePhase += this.pulseSpeed;

        // Bounce off edges
        if (this.x < 0 || this.x > width) this.vx *= -1;
        if (this.y < 0 || this.y > height) this.vy *= -1;
      }

      draw(ctx: CanvasRenderingContext2D) {
        const pulse = Math.sin(this.pulsePhase) * 0.3 + 0.7;
        const currentRadius = this.radius * pulse;

        const gradient = ctx.createRadialGradient(
          this.x, this.y, 0,
          this.x, this.y, currentRadius
        );
        
        gradient.addColorStop(0, this.color + '40');
        gradient.addColorStop(0.5, this.color + '20');
        gradient.addColorStop(1, this.color + '00');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Initialize
    const particles: Particle[] = [];
    const waves: Wave[] = [
      new Wave(canvasHeight * 0.3, '#4F46E5', 0.3, canvasWidth),
      new Wave(canvasHeight * 0.5, '#7C3AED', 0.25, canvasWidth),
      new Wave(canvasHeight * 0.7, '#EC4899', 0.2, canvasWidth),
    ];
    const orbs: Orb[] = Array.from({ length: 5 }, () => new Orb(canvasWidth, canvasHeight));

    let mouseX = -1000;
    let mouseY = -1000;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      
      // Create particles at mouse position
      for (let i = 0; i < 3; i++) {
        particles.push(new Particle(mouseX, mouseY));
      }
    };

    canvas.addEventListener('mousemove', handleMouseMove);

    // Animation loop
    let time = 0;
    const animate = () => {
      time += 0.01;

      // Animated gradient background
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      const hue1 = (time * 30) % 360;
      const hue2 = (time * 30 + 60) % 360;
      const hue3 = (time * 30 + 120) % 360;
      
      gradient.addColorStop(0, `hsla(${hue1}, 70%, 15%, 1)`);
      gradient.addColorStop(0.5, `hsla(${hue2}, 70%, 12%, 1)`);
      gradient.addColorStop(1, `hsla(${hue3}, 70%, 10%, 1)`);
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw and update orbs
      orbs.forEach(orb => {
        orb.update(canvas.width, canvas.height);
        orb.draw(ctx);
      });

      // Draw and update waves
      waves.forEach(wave => {
        wave.update();
        wave.draw(ctx, canvas.width);
      });

      // Update and draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.update();
        particle.draw(ctx);

        // Remove dead particles
        if (particle.life <= 0) {
          particles.splice(i, 1);
        }

        // Draw connections
        for (let j = i - 1; j >= 0; j--) {
          const other = particles[j];
          const dx = particle.x - other.x;
          const dy = particle.y - other.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < 100) {
            ctx.save();
            ctx.globalAlpha = (1 - distance / 100) * 0.3;
            ctx.strokeStyle = particle.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Random particle generation
      if (Math.random() < 0.05) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        particles.push(new Particle(x, y));
      }

      // Limit particles
      if (particles.length > 150) {
        particles.splice(0, particles.length - 150);
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', setSize);
      canvas.removeEventListener('mousemove', handleMouseMove);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -20,
        pointerEvents: 'auto',
      }}
    />
  );
}
