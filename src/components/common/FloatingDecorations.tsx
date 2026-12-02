import { motion } from 'motion/react';
import { Heart, Sparkles, Flower2, Star } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';

const items = [
  { Icon: Heart, top: '12%', left: '6%', delay: 0, size: 18 },
  { Icon: Sparkles, top: '20%', right: '8%', delay: 0.8, size: 20 },
  { Icon: Flower2, top: '65%', left: '4%', delay: 1.4, size: 22 },
  { Icon: Star, top: '76%', right: '7%', delay: 0.4, size: 16 },
  { Icon: Sparkles, top: '42%', right: '14%', delay: 1.9, size: 15 },
];

export function FloatingDecorations() {
  const reducedMotion = useUIStore((s) => s.reducedMotion);
  if (reducedMotion) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {items.map(({ Icon, top, left, right, delay, size }, idx) => (
        <motion.div
          key={idx}
          style={{ top, left, right }}
          className="absolute text-[#E98BB1]/45"
          animate={{
            y: [0, -10, 0],
            rotate: [0, 6, -6, 0],
            opacity: [0.4, 0.75, 0.4],
          }}
          transition={{
            duration: 5 + idx,
            repeat: Infinity,
            delay,
            ease: 'easeInOut',
          }}
        >
          <Icon size={size} />
        </motion.div>
      ))}
    </div>
  );
}
