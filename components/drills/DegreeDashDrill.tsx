import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DrillComponentProps, DegreeDashPhase, Scale } from '../../types';
import { getScale } from '../../services/music';
import { createTranslator } from '../../services/translations';
import DegreeDash from '../DegreeDash';
import { QuitIcon, HelpIcon } from '../Icons';
import { playUIClick } from '../../services/sound';

/**
 * DegreeDashDrill: Wrapper for the DegreeDash view component.
 */
const DegreeDashDrill: React.FC<DrillComponentProps> = ({ settings, onUpdatePerformance, handleFinish, currentQuestion, goToNextQuestion, onQuit }) => {
    const scale = useMemo(() => getScale(currentQuestion.key, currentQuestion.scaleType), [currentQuestion]);
    const [round, setRound] = useState(1);
    const [phase, setPhase] = useState<DegreeDashPhase>('fill_in');
    const [lives, setLives] = useState(3);
    const [timer, setTimer] = useState(50);
    const [hintTrigger, setHintTrigger] = useState(0);
    const t = createTranslator(settings.language);
    const HINT_COST = 1;

    const timerPercent = (timer / 50) * 100;
    const isTimerDanger = phase === 'timed_finale' && timerPercent < 25;
    const vignetteOpacity = phase === 'timed_finale' && timerPercent < 60 ? (1 - (timerPercent / 60)) * 0.8 : 0;

    useEffect(() => {
        if (phase !== 'timed_finale') return;

        const interval = setInterval(() => {
            setTimer(t => {
                if (t <= 1) {
                    clearInterval(interval);
                    handleFinish(false, t('tryAgain'), round - 1);
                    return 0;
                }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [phase, handleFinish, round, t]);

    const handlePlacement = (isCorrect: boolean) => {
        onUpdatePerformance({ 
            key: scale.key, 
            scaleType: scale.type, 
            drillMode: settings.drillMode, 
            isCorrect 
        });

        if (!isCorrect) {
            if (lives - 1 <= 0) {
                setLives(0);
                handleFinish(false, t('tryAgain'), round - 1);
            } else {
                setLives(l => l - 1);
            }
        }
    };
    
    const handleRoundComplete = () => {
        if (round >= 5) {
            setRound(6);
            setPhase('timed_finale');
            setTimer(50); // Reset timer for finale
        } else {
            setRound(r => r + 1);
            setPhase('fill_in');
            goToNextQuestion(); // Get a new key for the next round
        }
    };

    const handleHint = useCallback(() => {
        if (lives > HINT_COST) {
            setLives(l => l - HINT_COST);
            setHintTrigger(t => t + 1);
            playUIClick();
        }
    }, [lives]);

    return (
      <div className="flex flex-col w-full h-full">
          <div className={`vignette-overlay ${isTimerDanger ? 'vignette-danger' : ''}`} style={{ '--opacity': vignetteOpacity } as React.CSSProperties}></div>
          <header className="flex justify-between items-center text-stone-300 flex-shrink-0">
              <div className="font-bold text-lg text-stone-100">{t('round')} {round > 5 ? t('finalChallenge') : `${round}/5`}</div>
              
              <div className="text-center">
                  <div className="font-bold text-lg sm:text-xl text-fuchsia-400">{settings.bpm > 0 ? settings.bpm : '--'}</div>
                  <div className="text-xs">{t('bpm')}</div>
              </div>

              <div className="flex items-center gap-2 sm:gap-4">
                  <div className={`text-2xl font-bold ${phase === 'timed_finale' ? 'text-red-500' : 'text-orange-400'}`}>
                      {phase === 'timed_finale' ? timer : `${lives} ❤️`}
                  </div>
                   <button
                        onClick={handleHint}
                        disabled={lives <= HINT_COST}
                        title={t('hintRevealDegree', { cost: HINT_COST, life: t('life') })}
                        className="bg-sky-600 hover:bg-sky-700 text-white p-2 rounded-full disabled:bg-stone-600 disabled:cursor-not-allowed"
                    >
                        <HelpIcon className="h-5 w-5" />
                    </button>
                  <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
              </div>
          </header>
          <DegreeDash 
              scale={scale} 
              instrumentSettings={{ instrument: settings.instrument, handedness: settings.handedness }}
              phase={phase}
              round={round}
              disableHints={settings.drillMode === 'Degree Dash Pro'}
              onPlacement={handlePlacement}
              onRoundComplete={handleRoundComplete}
              hintTrigger={hintTrigger}
          />
      </div>
    );
};

export default DegreeDashDrill;