import React from 'react';

interface SequenceTrackerProps {
  sequenceLength: number;
  completedCount: number;
  lastCompleted: boolean;
}

const SequenceTracker: React.FC<SequenceTrackerProps> = ({ sequenceLength, completedCount, lastCompleted }) => {
  return (
    <div className="flex justify-center gap-2 sm:gap-3 p-2 bg-black/30 rounded-lg">
      {Array.from({ length: sequenceLength }).map((_, index) => {
        const isCompleted = index < completedCount;
        const isLastCompleted = lastCompleted && index === completedCount - 1;
        
        return (
          <div
            key={index}
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-sm sm:text-base border-2 transition-all duration-300 ${
              isCompleted
                ? 'bg-green-500 border-green-400 text-white'
                : 'bg-stone-700 border-stone-600 text-stone-400'
            } ${isLastCompleted ? 'animate-sequence-fill' : ''}`}
            style={{ animation: isLastCompleted ? 'sequence-fill 0.5s ease-out' : 'none' }}
          >
            {index + 1}
          </div>
        );
      })}
    </div>
  );
};

export default SequenceTracker;