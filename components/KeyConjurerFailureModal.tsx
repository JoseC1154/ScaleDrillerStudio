import React, { useMemo } from 'react';
import { Piano } from './Piano';
import { ALL_NOTES } from '../constants';
import { Language } from '../types';
import { createTranslator } from '../services/translations';

interface KeyConjurerFailureModalProps {
  onClose: () => void;
  onTryAgain: () => void;
  language: Language;
}

const KeyConjurerFailureModal: React.FC<KeyConjurerFailureModalProps> = ({ onClose, onTryAgain, language }) => {
  const t = createTranslator(language);

  const noteLabels = useMemo(() => {
    const labels: { [uniqueId: string]: string } = {};
    for (let octave = 3; octave <= 5; octave++) {
      for (const note of ALL_NOTES) {
        labels[`${note}${octave}`] = note;
      }
    }
    return labels;
  }, []);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-key-appear">
      <div 
        className="bg-stone-900 border border-red-500/50 rounded-xl p-6 max-w-2xl w-full text-center shadow-2xl flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-3xl font-bold text-red-400 mb-4">{t('beatsDropped')}</h2>
        <p className="text-stone-300 mb-6 max-w-lg mx-auto">
          {t('keyConjurerFailureMessage')}
        </p>
        <div className="mb-6 rounded-lg overflow-hidden border-2 border-stone-700">
          <Piano
            onNotePlayed={() => {}} // No interaction needed
            disabled={true}
            range={{ startMidi: 48, keyCount: 37 }} // C3 to C6
            noteLabels={noteLabels}
            labelMode="notes"
            size="compact"
          />
        </div>
        <div className="mt-6 flex flex-col sm:flex-row-reverse gap-4">
            <button
              onClick={onTryAgain}
              className="w-full sm:flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 px-4 rounded-lg text-lg transition-transform transform hover:scale-105"
            >
              {t('tryAgain')}
            </button>
            <button
              onClick={onClose}
              className="w-full sm:flex-1 bg-stone-600 hover:bg-stone-500 text-white font-bold py-3 px-4 rounded-lg text-lg transition"
            >
              {t('backToSettings')}
            </button>
        </div>
      </div>
    </div>
  );
};

export default KeyConjurerFailureModal;