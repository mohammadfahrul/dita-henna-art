import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface ScrollWordHeadingProps {
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  children: React.ReactNode;
  stagger?: number;
  duration?: number;
  delay?: number;
  start?: string;
}

function splitNodesIntoWords(node: React.ReactNode, keyPrefix = 'w'): React.ReactNode {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return null;
  }

  if (typeof node === 'string' || typeof node === 'number') {
    const parts = String(node).split(/(\s+)/);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (/^\s+$/.test(part)) {
        return <React.Fragment key={`${keyPrefix}-sp-${idx}`}>{part}</React.Fragment>;
      }
      return (
        <span
          key={`${keyPrefix}-wd-${idx}`}
          className="inline-block overflow-hidden align-bottom pb-[0.1em] -mb-[0.1em]"
        >
          <span className="gsap-word inline-block will-change-transform">{part}</span>
        </span>
      );
    });
  }

  if (Array.isArray(node)) {
    return node.map((child, idx) => (
      <React.Fragment key={`${keyPrefix}-arr-${idx}`}>
        {splitNodesIntoWords(child, `${keyPrefix}-${idx}`)}
      </React.Fragment>
    ));
  }

  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    if (node.type === 'br') {
      return node;
    }
    return React.cloneElement(node, {
      ...node.props,
      children: splitNodesIntoWords(node.props.children, `${keyPrefix}-el`),
    });
  }

  return node;
}

export const ScrollWordHeading: React.FC<ScrollWordHeadingProps> = ({
  as: Tag = 'h2',
  className = '',
  children,
  stagger = 0.06,
  duration = 0.75,
  delay = 0,
  start = 'top 88%',
}) => {
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const el = headingRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const wordEls = el.querySelectorAll<HTMLElement>('.gsap-word');
    if (wordEls.length === 0 || prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordEls,
        {
          yPercent: 110,
          opacity: 0,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration,
          delay,
          stagger,
          ease: 'power3.out',
          clearProps: 'transform,willChange',
          scrollTrigger: {
            trigger: el,
            start,
            once: true,
          },
        }
      );
    }, headingRef);

    return () => {
      ctx.revert();
    };
  }, [children, stagger, duration, delay, start]);

  return (
    <Tag ref={headingRef} className={className}>
      {splitNodesIntoWords(children)}
    </Tag>
  );
};
