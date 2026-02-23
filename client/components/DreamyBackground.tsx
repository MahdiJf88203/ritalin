import { useEffect, useRef } from 'react';

export default function DreamyBackground({ theme = 'dark' }: { theme?: 'light' | 'dark' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // تنظیم اندازه
    const setSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    setSize();
    window.addEventListener('resize', setSize);

    // پارتیکل‌ها
    const particles = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 1.2 + 1.2,
      speed: 0.2 + Math.random() * 0.38,
      angle: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.12,
      color: theme === 'dark'
        ? `rgba(${120 + Math.random() * 80},${170 + Math.random()*70},255,`
        : `rgba(${220 + Math.random()*15},${240 + Math.random()*15},${255 - Math.random()*30},`,
    }));

    // خطوط موجی
    const waves = theme === 'light'
      ? [
        { offset: 0, color: 'rgba(163, 211, 255, 0.10)', width: 1, speed: 0.11, amp: 13 },
        { offset: 120, color: 'rgba(150, 221, 240, 0.12)', width: 0.8, speed: 0.14, amp: 14 },
        { offset: 220, color: 'rgba(180, 197, 256, 0.09)', width: 1.1, speed: 0.10, amp: 12 },
      ]
      : [
        { offset: 0, color: 'rgba(101, 158, 255, 0.17)', width: 1.6, speed: 0.09, amp: 18 },
        { offset: 120, color: 'rgba(170, 255, 229, 0.15)', width: 1.0, speed: 0.13, amp: 25 },
        { offset: 220, color: 'rgba(180, 130, 250, 0.17)', width: 2, speed: 0.08, amp: 30 },
      ];

    let t = 0;
    function draw() {
      const currentCanvas = canvasRef.current;
      if (!ctx || !currentCanvas) return;
      t += 1;
      const canvasWidth = currentCanvas.width;
      const canvasHeight = currentCanvas.height;
      
      // گرادیان زمینه
      let grad;
      if (theme === 'light') {
        grad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
        grad.addColorStop(0, '#f5faff');
        grad.addColorStop(0.4, '#e9f6ff');
        grad.addColorStop(1, '#c6eaff');
      } else {
        grad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
        grad.addColorStop(0, '#313fa194');
        grad.addColorStop(0.45, '#33f6fd76');
        grad.addColorStop(1, '#a07fffba');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // پارتیکل‌ها
      for (const p of particles) {
        p.x += Math.cos(p.angle) * p.speed * 0.33;
        p.y += Math.sin(p.angle) * p.speed * 0.27;
        p.angle += 0.004 + Math.random() * 0.003;
        if (p.x < -10) p.x = canvasWidth + 10;
        if (p.x > canvasWidth + 10) p.x = -10;
        if (p.y < -10) p.y = canvasHeight + 10;
        if (p.y > canvasHeight + 10) p.y = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + Math.sin(t / 120 + p.x) * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = p.color + p.alpha + ")";
        ctx.shadowColor = theme === 'dark' ? '#a8eaff' : '#eaf6ff';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // خطوط موجی
      waves.forEach((wave, idx) => {
        ctx.beginPath();
        for (let x = 0; x < canvasWidth; x += 3) {
          const y = canvasHeight / (2 + idx * 1.2) + Math.sin((x + wave.offset + t * wave.speed * 4) / 43) * wave.amp
            + Math.cos((x - t * wave.speed * 3) / 57) * (wave.amp * 0.41);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = wave.width;
        ctx.shadowColor = theme === 'dark' ? '#00e1fbaa' : '#d8f8ff';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      });
      animationRef.current = requestAnimationFrame(draw);
    }
    draw();
    return () => {
      window.removeEventListener('resize', setSize);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -20,
        pointerEvents: 'none',
        transition: 'background 0.6s',
      }}
    />
  );
}
