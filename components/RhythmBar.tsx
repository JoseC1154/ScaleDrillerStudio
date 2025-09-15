import React from 'react';

interface RhythmBarProps {
  bpm: number;
  isActive: boolean;
}

const RhythmBar: React.FC<RhythmBarProps> = React.memo(({ bpm, isActive }) => {
  if (!isActive || bpm <= 0) {
    return null;
  }
  return <div className="rhythm-bar" style={{ animationDuration: `${60 / bpm}s` }} />;
});

RhythmBar.displayName = 'RhythmBar';

export default RhythmBar;
