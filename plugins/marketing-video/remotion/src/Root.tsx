import React from 'react';
import { Composition } from 'remotion';
import { TitleCard, TitleCardProps } from './TitleCard';

const defaults: TitleCardProps = {
  text: 'Te esperamos',
  subtitle: 'Dirección y horarios acá',
  from: '#ff3d6e',
  to: '#ff9a4d',
  color: '#ffffff',
  frames: 90,
};

export const Root: React.FC = () => (
  <Composition
    id="TitleCard"
    component={TitleCard}
    durationInFrames={90}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={defaults}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(15, Math.round(props.frames)) })}
  />
);
