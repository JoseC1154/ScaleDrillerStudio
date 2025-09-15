import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DrillComponentProps, Note, InstrumentLabelMode } from '../../types';
import { getScale, getNoteFromUniqueId } from '../../services/music';
import { ALL_NOTES } from '../../constants';
import { playBeatSound, playChimeSound, playIncorrectSound, playNoteSound, playUIClick } from '../../services/sound';
import { playVibration, VIBRATION_PATTERNS } from '../../services/haptics';
import { createTranslator } from '../../services/translations';
import { Piano } from '../Piano';
import Fretboard from '../Fretboard';
import RhythmBar from '../RhythmBar';
import SequenceTracker from '../GalaxyConstructor';
import { QuitIcon } from '../Icons';

/**
 * ScaleSequencerDrill: A puzzle drill to arrange scale notes in order.
 */
const ScaleSequencerDrill: React.FC<DrillComponentProps> = ({ settings, quizPhase, onUpdatePerformance, handleFinish, currentQuestion, goToNextQuestion, onQuit }) => {
    const scale = useMemo(() => getScale(currentQuestion.key, currentQuestion.scaleType), [currentQuestion]);
    const targetNotes = useMemo(() => scale.notes, [scale]);
    const t = createTranslator(settings.language);

    const [beats, setBeats] = useState(settings.totalBeats);
    const [score, setScore] = useState(0);
    const [scoreChange, setScoreChange] = useState<{ value: number, id: number } | null>(null);

    const [sequencedNotes, setSequencedNotes] = useState<Note[]>([]);
    const [feedback, setFeedback] = useState<{ type: 'correct' | 'incorrect'; note: string, key: number } | null>(null);
    const [lastCompleted, setLastCompleted] = useState(false);

    // Reset sequence on new question
    useEffect(() => {
        setSequencedNotes([]);
    }, [currentQuestion]);

    // Beat timer
    useEffect(() => {
        if (quizPhase !== 'active' || settings.bpm === 0) return;
        const intervalTime = (60 / settings.bpm) * 1000;
        const interval = setInterval(() => {
            playBeatSound();
            setBeats(b => {
                if (b - 1 <= 0) {
                    clearInterval(interval);
                    handleFinish(false, undefined, score);
                    return 0;
                }
                return b - 1;
            });
        }, intervalTime);
        return () => clearInterval(interval);
    }, [quizPhase, settings.bpm, handleFinish, score]);

    const handleAnswer = useCallback(async (playedUniqueNote: string) => {
        if (feedback) return;
        
        const playedNoteName = getNoteFromUniqueId(playedUniqueNote);
        if (!playedNoteName || !targetNotes.includes(playedNoteName)) return;

        const nextNoteToSequence = targetNotes[sequencedNotes.length];
        const isCorrect = playedNoteName === nextNoteToSequence;
        
        onUpdatePerformance({ ...currentQuestion, isCorrect, drillMode: settings.drillMode });
        setFeedback({ type: isCorrect ? 'correct' : 'incorrect', note: playedNoteName, key: Date.now() });
        setLastCompleted(false);

        if (isCorrect) {
            await playChimeSound();
            await playNoteSound(playedNoteName, settings.instrument);
            setBeats(b => b + settings.beatAward);
            setScoreChange({ value: settings.beatAward, id: Date.now() });

            setTimeout(() => {
                const newSequenced = [...sequencedNotes, playedNoteName];
                setSequencedNotes(newSequenced);
                setFeedback(null);
                setLastCompleted(true);

                if (newSequenced.length === targetNotes.length) {
                    setScore(s => s + 1);
                    setBeats(b => b + 20); // Completion bonus
                    setScoreChange({ value: 20, id: Date.now() });
                    // Playback arpeggio
                    targetNotes.forEach((note, i) => {
                        setTimeout(() => playNoteSound(note, settings.instrument), i * 150);
                    });
                    setTimeout(() => goToNextQuestion(), 1500);
                }
            }, 200);
        } else {
            playIncorrectSound();
            playVibration(VIBRATION_PATTERNS.INCORRECT);
            setBeats(b => Math.max(0, b - settings.beatPenalty));
            setScoreChange({ value: -settings.beatPenalty, id: Date.now() });
            setTimeout(() => setFeedback(null), 500);
        }
    }, [feedback, sequencedNotes, targetNotes, currentQuestion, settings, onUpdatePerformance, goToNextQuestion]);

    const healthPercent = (beats / settings.totalBeats) * 100;
    const isDanger = healthPercent < 25;
    const vignetteOpacity = healthPercent < 60 ? (1 - (healthPercent / 60)) * 0.8 : 0;
    
    const renderedInstrument = useMemo(() => {
        const nonScaleNotes = ALL_NOTES.filter(n => !targetNotes.includes(n));
        const incorrectNote = feedback?.type === 'incorrect' ? feedback.note : null;

        const commonProps = {
            onNotePlayed: handleAnswer,
            highlightedNotes: targetNotes,
            correctNotes: sequencedNotes,
            incorrectNote: incorrectNote,
            disabledNotes: nonScaleNotes,
            scale: scale,
            labelMode: 'notes' as InstrumentLabelMode,
        };
        switch (settings.instrument) {
            case 'Piano': return <Piano {...commonProps} range={{ startMidi: 36, keyCount: 49 }} />;
            case 'Guitar': case 'Bass': return <Fretboard {...commonProps} instrument={settings.instrument} handedness={settings.handedness} />;
            default: return null;
        }
    }, [handleAnswer, targetNotes, sequencedNotes, feedback, scale, settings]);
    
    return (
        <div className="relative z-10 flex flex-col w-full h-full">
             <RhythmBar bpm={settings.bpm} isActive={quizPhase === 'active'} />
             <div className={`vignette-overlay ${isDanger ? 'vignette-danger' : ''}`} style={{ '--opacity': vignetteOpacity } as React.CSSProperties}></div>
            <header className="grid grid-cols-3 items-center text-stone-300 flex-shrink-0">
                <div className="flex items-center gap-4">
                    <div className={`text-2xl sm:text-3xl font-bold relative ${beats <= 10 ? 'text-red-500 animate-pulse' : 'text-orange-400'}`}>
                        {beats}<span className="text-sm sm:text-base font-normal text-stone-400 ml-1">{t('beats')}</span>
                        {scoreChange && <span key={scoreChange.id} className={`absolute -top-6 right-0 text-xl sm:text-2xl font-bold animate-float-up ${scoreChange.value > 0 ? 'text-green-400' : 'text-red-500'}`}>{scoreChange.value > 0 ? `+${scoreChange.value}` : scoreChange.value}</span>}
                    </div>
                </div>
                 <div className="text-center">
                    <div className="font-bold text-lg sm:text-xl text-stone-100">{t('sequenced')}: {score}</div>
                </div>
                <div className="flex justify-end">
                    <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
                </div>
            </header>
            <div className="drill-layout flex-1 flex flex-col lg:flex-row gap-2 sm:gap-4 min-h-0 mt-2 sm:mt-4">
                <div className="instrument-panel relative flex-1 flex flex-col items-center justify-center min-h-0 min-w-0 lg:order-1 overflow-hidden rounded-lg">
                    {renderedInstrument}
                </div>
                <div className="question-panel flex flex-col gap-2 sm:gap-4 lg:w-1/3 lg:max-w-sm lg:order-2">
                    <div className="prompt-container text-center p-2 sm:p-4 rounded-lg bg-black/30 flex-1 flex flex-col justify-center items-center gap-4">
                        <p className="text-xl sm:text-2xl font-semibold text-stone-100">
                           {t('sequenceTheScale', { key: scale.key, scaleType: scale.type })}
                        </p>
                         <SequenceTracker sequenceLength={7} completedCount={sequencedNotes.length} lastCompleted={lastCompleted} />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ScaleSequencerDrill;