import React, { useEffect, useRef } from 'react';

interface HUDProps {
  active: boolean;
  volume: number;
  isSpeaking: boolean;
  command: string | null;
}

export const HUD: React.FC<HUDProps> = ({ active, volume, isSpeaking, command }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let rotation = 0;
    
    const draw = () => {
      if (!canvas) return;
      
      // Handle resizing
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.clearRect(0, 0, w, h);

      // Base Styles
      ctx.strokeStyle = active ? '#22d3ee' : '#164e63'; // Cyan-400 vs Cyan-900
      ctx.lineWidth = 2;
      ctx.shadowBlur = active ? 10 : 0;
      ctx.shadowColor = '#22d3ee';

      // 1. Central Core
      ctx.beginPath();
      const coreRadius = active ? 30 + (volume * 20) : 30;
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fillStyle = active ? `rgba(34, 211, 238, ${0.2 + volume})` : 'rgba(22, 78, 99, 0.1)';
      ctx.fill();
      ctx.stroke();

      // 2. Inner Spinning Ring (Counter-Clockwise)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-rotation * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 60, 0, Math.PI * 1.5); // Open circle
      ctx.strokeStyle = active ? '#06b6d4' : '#164e63';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      // 3. Middle Spinning Ring (Clockwise)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.beginPath();
      ctx.arc(0, 0, 80, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34, 211, 238, ${active ? 0.5 : 0.1})`;
      ctx.setLineDash([10, 20]);
      ctx.lineWidth = 2;
      ctx.stroke();
      
      // Add "ticks" on the ring
      for(let i=0; i<12; i++) {
          ctx.rotate(Math.PI / 6);
          ctx.beginPath();
          ctx.moveTo(85, 0);
          ctx.lineTo(95, 0);
          ctx.stroke();
      }
      ctx.restore();

      // 4. Outer Pulse Ring (Reacts to AI Speaking)
      if (isSpeaking) {
          ctx.beginPath();
          const pulseRadius = 100 + (Math.sin(rotation * 5) * 5) + (Math.random() * 5);
          ctx.arc(cx, cy, pulseRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(34, 211, 238, 0.8)`;
          ctx.lineWidth = 1;
          ctx.stroke();
      }
      
      // 5. Outer Static Decor
      ctx.beginPath();
      ctx.arc(cx, cy, 120, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(22, 78, 99, 0.3)`;
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
      ctx.stroke();

      // 6. Command Overlay (New)
      if (command) {
         ctx.save();
         ctx.font = 'bold 16px "Courier New"';
         const text = `COMMAND: ${command.toUpperCase()}`;
         const textMetrics = ctx.measureText(text);
         
         // Background pill for text
         ctx.fillStyle = 'rgba(22, 78, 99, 0.8)';
         ctx.roundRect(
            cx - textMetrics.width / 2 - 10, 
            cy + 130, 
            textMetrics.width + 20, 
            30, 
            4
         );
         ctx.fill();
         ctx.strokeStyle = '#22d3ee';
         ctx.lineWidth = 1;
         ctx.stroke();

         // Text with pulse effect
         ctx.fillStyle = `rgba(34, 211, 238, ${0.7 + Math.sin(rotation * 15) * 0.3})`;
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText(text, cx, cy + 145);
         ctx.restore();
      }

      // Update rotation
      rotation += 0.01;
      
      // Request next frame
      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => cancelAnimationFrame(animationFrameId);
  }, [active, volume, isSpeaking, command]);

  return (
    <canvas 
        ref={canvasRef} 
        className="w-[400px] h-[400px] max-w-full"
    />
  );
};