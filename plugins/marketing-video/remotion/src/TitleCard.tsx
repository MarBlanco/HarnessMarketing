import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export type TitleCardProps = { text: string; subtitle?: string; from: string; to: string; color: string; frames: number };

// Cierre o título animado: fondo degradado que se mueve, palabras que entran una por una y subtítulo que aparece después.
export const TitleCard: React.FC<TitleCardProps> = ({ text, subtitle, from, to, color }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const angle = interpolate(frame, [0, durationInFrames], [135, 200]);
  const fadeOut = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], { extrapolateLeft: 'clamp' });
  const words = text.split(' ');
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${angle}deg, ${from}, ${to})`, opacity: fadeOut, justifyContent: 'center', alignItems: 'center', padding: 80 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 28, fontFamily: 'Arial, sans-serif', fontWeight: 900, fontSize: 150, color, textAlign: 'center', lineHeight: 1.05 }}>
        {words.map((w, i) => {
          const s = spring({ frame: frame - i * 5, fps, config: { damping: 12, stiffness: 140 } });
          return <span key={i} style={{ transform: `translateY(${(1 - s) * 80}px) scale(${0.7 + 0.3 * s})`, opacity: s }}>{w}</span>;
        })}
      </div>
      {subtitle ? (
        <div style={{ marginTop: 60, fontFamily: 'Arial, sans-serif', fontSize: 56, color, opacity: interpolate(frame, [words.length * 5 + 8, words.length * 5 + 22], [0, 0.95], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
          {subtitle}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
