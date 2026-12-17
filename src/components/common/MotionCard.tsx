import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface MotionCardProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
  hoverY?: number;
  hoverScale?: number;
  interactive?: boolean;
  enableLayout?: boolean;
  onClick?: () => void;
}

export const MotionCard: React.FC<MotionCardProps> = ({
  children,
  className = '',
  index = 0,
  hoverY = -6,
  hoverScale = 1.012,
  interactive = false,
  enableLayout = false,
  onClick,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div onClick={onClick} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      layout={enableLayout ? 'position' : false}
      onClick={onClick}
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={enableLayout ? { opacity: 0, scale: 0.94, transition: { duration: 0.2 } } : undefined}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.55,
        delay: Math.min(index, 6) * 0.08,
        ease: [0.22, 1, 0.36, 1],
        layout: { type: 'spring', stiffness: 300, damping: 28 },
      }}
      whileHover={{
        y: hoverY,
        scale: hoverScale,
        transition: { type: 'spring', stiffness: 320, damping: 24 },
      }}
      whileTap={interactive || onClick ? { scale: 0.99 } : undefined}
      className={className}
    >
      {children}
    </motion.div>
  );
};
