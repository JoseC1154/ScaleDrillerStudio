import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { DrillComponentProps, Note, QuizPhase } from '../../types';
import { ALL_NOTES } from '../../constants';
import { playCorrectSound, playIncorrectSound, playBeatSound, playNoteSound, playUIClick } from '../../services/sound';
import { playVibration, VIBRATION_PATTERNS } from '../../services/haptics';
import { shuffleArray } from '../../services/music';
import { createTranslator } from '../../services/translations';
import { Piano } from '../Piano';
import Fretboard from '../Fretboard';
import WarpSpeedBackground from '../WarpSpeedBackground';
import FeedbackBadge from '../FeedbackBadge';
import RhythmBar from '../RhythmBar';
import { HelpIcon, QuitIcon } from '../Icons';

/**
 * KeyConjurerDrill: An adaptive, high-speed drill for note recognition mastery.
 */
const KeyConjurerDrill: React.FC<DrillComponentProps> = ({ settings, onUpdatePerformance, handleFinish, quizPhase, onQuit }) => {
    const [level, setLevel] = useState(1);
    const [currentBpm, setCurrentBpm] = useState(settings.bpm);
    const [levelUpAnimation, setLevelUpAnimation] = useState(false);
    
    const [beats, setBeats] = useState(settings.totalBeats);
    const [mastered, setMastered] = useState(new Set<Note>());
    const [unmasteredPool, setUnmasteredPool] = useState<Note[]>(() => shuffleArray([...ALL_NOTES]));
    const [currentNote, setCurrentNote] = useState<Note | null>(null);
    
    const [feedback, setFeedback] = useState<{ note: string, correct: boolean } | null>(null);
    const [scoreChange, setScoreChange] = useState<{ value: number, id: number } | null>(null);
    const [mcqOptions, setMcqOptions] = useState<Note[]>([]);
    const [revealedNotes, setRevealedNotes] = useState(new Set<Note>(['C', 'F']));
    const [feedbackBadge, setFeedbackBadge] = useState<{ text: string, id: number } | null>(null);
    const hintTickCounterRef = useRef(0);
    const t = createTranslator(settings.language);

    const HINT_COST = 10;

    const memoizedRhythmBar = useMemo(() => (
        <RhythmBar key={currentBpm} bpm={currentBpm} isActive={quizPhase === 'active'} />
    ), [currentBpm, quizPhase]);

    // Initial question setup
    useEffect(() => {
        if (quizPhase === 'active' && !currentNote) {
            setCurrentNote(unmasteredPool[0]);
        }
    }, [quizPhase, currentNote, unmasteredPool]);

    // MCQ options generation
    useEffect(() => {
        if (quizPhase === 'active' && currentNote) {
            const distractors = ALL_NOTES
                .filter(n => n !== currentNote)
                .sort(() => 0.5 - Math.random())
                .slice(0, 3);
            setMcqOptions(shuffleArray([currentNote, ...distractors]));
        }
    }, [quizPhase, currentNote]);

    // Beat timer
    useEffect(() => {
        if (quizPhase !== 'active' || currentBpm === 0) return;
        const intervalTime = (60 / currentBpm) * 1000;

        const interval = setInterval(() => {
            playBeatSound();
            playVibration(VIBRATION_PATTERNS.TICK);
            
            setBeats(b => {
                const newBeats = b - 1;
                if (newBeats <= 0) {
                    clearInterval(interval);
                    handleFinish(false, undefined, level);
                    return 0;
                }
                return newBeats;
            });

            hintTickCounterRef.current += 1;
            if (hintTickCounterRef.current >= 10) {
                hintTickCounterRef.current = 0;
                setRevealedNotes(prevRevealed => {
                    const removable = [...prevRevealed].filter(n => !mastered.has(n) && n !== currentNote);
                    if (removable.length > 0) {
                        const noteToRemove = removable[Math.floor(Math.random() * removable.length)];
                        const newRevealed = new Set(prevRevealed);
                        newRevealed.delete(noteToRemove);
                        return newRevealed;
                    }
                    return prevRevealed;
                });
            }
        }, intervalTime);

        return () => clearInterval(interval);
    }, [quizPhase, currentBpm, handleFinish, mastered, currentNote, level]);

    const handleAnswer = useCallback(async (playedNoteName: Note) => {
        if (feedback || !currentNote) return;

        await playNoteSound(playedNoteName, settings.instrument);
        
        const isCorrect = playedNoteName === currentNote;
        setFeedback({ note: playedNoteName, correct: isCorrect });
        onUpdatePerformance({ isCorrect, drillMode: settings.drillMode });
        
        if (isCorrect) {
            playCorrectSound();
            setFeedbackBadge({ text: t('excellent', { note: currentNote }), id: Date.now() });
            setBeats(b => b + settings.beatAward);
            setScoreChange({ value: settings.beatAward, id: Date.now() });
            setRevealedNotes(prev => new Set(prev).add(currentNote));

            setTimeout(() => {
                setFeedback(null);
                const newMastered = new Set(mastered).add(currentNote);
                setMastered(newMastered);

                const remainingInPool = unmasteredPool.filter(n => !newMastered.has(n));
                
                if (remainingInPool.length === 0) {
                    if (level >= 10) {
                        handleFinish(true, t('allKeysMastered'), 10);
                    } else {
                        setLevelUpAnimation(true);
                        setTimeout(() => setLevelUpAnimation(false), 1500);
                        
                        setLevel(prev => prev + 1);
                        setCurrentBpm(prev => prev + 10);
                        setMastered(new Set());
                        const newPool = shuffleArray([...ALL_NOTES]);
                        setUnmasteredPool(newPool);
                        setRevealedNotes(new Set(['C', 'F']));
                        setCurrentNote(newPool[0]);
                        setBeats(b => b + 10); // Level complete bonus
                    }
                } else {
                    const nextNoteIndex = (unmasteredPool.indexOf(currentNote) + 1) % unmasteredPool.length;
                    setCurrentNote(unmasteredPool[nextNoteIndex]);
                }
            }, 800);
        } else {
            playIncorrectSound();
            playVibration(VIBRATION_PATTERNS.INCORRECT);
            setFeedbackBadge({ text: t('tryAgain'), id: Date.now() });
            setBeats(b => Math.max(0, b - settings.beatPenalty));
            setScoreChange({ value: -settings.beatPenalty, id: Date.now() });

            setRevealedNotes(prevRevealed => {
                const removable = [...prevRevealed].filter(n => n !== currentNote);
                
                if (removable.length > 0) {
                    const noteToRemove = removable[Math.floor(Math.random() * removable.length)];
                    const newRevealed = new Set(prevRevealed);
                    newRevealed.delete(noteToRemove);
                    return newRevealed;
                }
                return prevRevealed;
            });

            setTimeout(() => setFeedback(null), 800);
        }
    }, [feedback, currentNote, settings.instrument, settings.drillMode, settings.beatAward, settings.beatPenalty, onUpdatePerformance, mastered, unmasteredPool, handleFinish, t, level]);
    
    const handleHint = useCallback(() => {
        if (beats <= HINT_COST) return;

        const notesToReveal = unmasteredPool.filter(n => !revealedNotes.has(n) && n !== currentNote);
        if (notesToReveal.length > 0) {
            const noteToReveal = notesToReveal[Math.floor(Math.random() * notesToReveal.length)];
            setBeats(b => b - HINT_COST);
            setRevealedNotes(prev => new Set(prev).add(noteToReveal));
            playUIClick();
        }
    }, [beats, unmasteredPool, revealedNotes, currentNote]);

    const healthPercent = (beats / settings.totalBeats) * 100;
    const isDanger = healthPercent < 25;
    const vignetteOpacity = healthPercent < 60 ? (1 - (healthPercent / 60)) * 0.8 : 0;

    const renderedInstrument = useMemo(() => {
        const commonProps = {
            onNotePlayed: () => {},
            correctNotes: feedback?.correct ? [feedback.note] : [],
            incorrectNote: feedback && !feedback.correct ? feedback.note : null,
            drillMode: settings.drillMode, quizPhase,
            highlightedNotes: currentNote ? [currentNote] : [],
            revealedNoteNames: revealedNotes
        };
        switch (settings.instrument) {
            case 'Piano': return <Piano {...commonProps} range={{ startMidi: 36, keyCount: 61 }} />;
            case 'Guitar': case 'Bass': return <Fretboard {...commonProps} instrument={settings.instrument} handedness={settings.handedness} labelMode="notes" scale={null} />;
            default: return null;
        }
    }, [feedback, settings, quizPhase, currentNote, revealedNotes]);

    return (
        <div className="relative z-10 flex flex-col w-full h-full">
            {feedbackBadge && <FeedbackBadge key={feedbackBadge.id} text={feedbackBadge.text} />}
            <div className={`vignette-overlay ${isDanger ? 'vignette-danger' : ''}`} style={{ '--opacity': vignetteOpacity } as React.CSSProperties}></div>
            {memoizedRhythmBar}
            
            <header className="grid grid-cols-3 items-center text-stone-300 flex-shrink-0">
                <div className="flex items-center gap-4">
                     <div className={`text-2xl sm:text-3xl font-bold relative ${beats <= 10 ? 'text-red-500 animate-pulse' : 'text-orange-400'}`}>
                        {beats}<span className="text-sm sm:text-base font-normal text-stone-400 ml-1">{t('beats')}</span>
                        {scoreChange && <span key={scoreChange.id} className={`absolute -top-6 right-0 text-xl sm:text-2xl font-bold animate-float-up ${scoreChange.value > 0 ? 'text-green-400' : 'text-red-500'}`}>{scoreChange.value > 0 ? `+${scoreChange.value}` : scoreChange.value}</span>}
                    </div>
                </div>

                <div className="text-center space-y-1">
                    <div className="font-bold text-lg text-stone-100">{t('level')} {level}</div>
                    <div className={`text-xs h-4 ${levelUpAnimation ? 'animate-level-up text-yellow-300 font-bold' : ''}`}>
                        {levelUpAnimation ? t('levelUp') : `${mastered.size}/12 ${t('masteredSuffix')}`}
                    </div>
                </div>

                <div className="flex justify-end items-center gap-2 sm:gap-4">
                     <div className="text-center">
                        <div className="font-bold text-lg sm:text-xl text-fuchsia-400">{currentBpm}</div>
                        <div className="text-xs">{t('bpm')}</div>
                    </div>
                    <button 
                        onClick={handleHint} 
                        disabled={beats <= HINT_COST || unmasteredPool.every(n => revealedNotes.has(n))}
                        title={t('hintRevealNote', { cost: HINT_COST })}
                        className="bg-sky-600 hover:bg-sky-700 text-white p-2 rounded-full disabled:bg-stone-600 disabled:cursor-not-allowed"
                    >
                        <HelpIcon className="h-5 w-5" />
                    </button>
                    <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
                </div>
            </header>
            
            <div className="drill-layout flex-1 flex flex-col lg:flex-row gap-4 min-h-0 mt-4">
                 <div className="instrument-panel relative flex-1 flex flex-col items-center justify-center min-h-0 min-w-0 lg:order-1 overflow-hidden rounded-lg">
                    <WarpSpeedBackground bpm={currentBpm} />
                    <div className="relative z-10 w-full flex-1 flex items-center justify-center">{renderedInstrument}</div>
                </div>
                <div className="question-panel flex flex-col gap-4 lg:w-1/3 lg:max-w-sm lg:order-2">
                    <div className="prompt-container text-center p-4 rounded-lg bg-black/30 flex-1 flex flex-col justify-center">
                        <p className="text-2xl font-semibold text-stone-100">{t('whatIsThisNote')}</p>
                        <div className="text-xs text-stone-400 mt-4 space-y-2">
                            <p>{t('keyConjurerHelp1')}</p>
                            <p>{t('keyConjurerHelp2')}</p>
                        </div>
                    </div>
                     <div className="actions-container grid grid-cols-2 gap-2">
                        {mcqOptions.map(option => (
                            <button
                                key={option}
                                onClick={() => handleAnswer(option)}
                                disabled={!!feedback}
                                className="py-4 px-2 rounded-lg font-bold text-lg transition-colors duration-200 bg-stone-800 hover:bg-stone-700 text-white disabled:opacity-50"
                            >
                                {option}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default KeyConjurerDrill;
