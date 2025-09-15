import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DrillComponentProps, Scale, MusicKey, Note, Question, InstrumentLabelMode } from '../../types';
import { getScale, getUniqueAnswersForQuestion, getNoteFromUniqueId } from '../../services/music';
import { useMidi } from '../../hooks/useMidi';
import { useAudioPitch } from '../../hooks/useAudioPitch';
import { Piano } from '../Piano';
import Fretboard from '../Fretboard';
import HelpModal from '../HelpModal';
import { MUSIC_KEYS } from '../../constants';
import { playNoteSound, playCorrectSound, playIncorrectSound, playUIClick } from '../../services/sound';
import { HelpIcon, ToggleDegreesIcon, QuitIcon } from '../Icons';
import { playVibration, VIBRATION_PATTERNS } from '../../services/haptics';
import { useSustainedNote } from '../../hooks/useSustainedNote';
import WarpSpeedBackground from '../WarpSpeedBackground';
import RhythmBar from '../RhythmBar';
import { createTranslator, TKey } from '../../services/translations';


const QUESTION_BEAT_LIMIT = 10;
const BPM_INCREASE_THRESHOLD = 10;
const BPM_INCREMENT = 10;

/**
 * StandardDrill: Handles all "find the note" style drills.
 * (Practice, Time Attack, BPM Challenge, Nashville, Degrees, Intervals, Chords, Detective, etc.)
 */
const StandardDrill: React.FC<DrillComponentProps> = ({ settings, onQuit, onUpdatePerformance, handleFinish, questions, currentQuestion, goToNextQuestion, quizPhase }) => {
    const [score, setScore] = useState(0);
    const [gameState, setGameState] = useState<'playing' | 'feedback'>('playing');
    const [feedbackDetails, setFeedbackDetails] = useState<{ status: 'correct' | 'incorrect' | 'found'; playedNote: string | null; correctAnswers: string[] } | null>(null);
    const [feedbackQuestion, setFeedbackQuestion] = useState<Question | null>(null);
    const [scoreChange, setScoreChange] = useState<{ value: number, id: number } | null>(null);
    const [instrumentLabelMode, setInstrumentLabelMode] = useState<InstrumentLabelMode>('notes');
    const [showHelp, setShowHelp] = useState(false);
    
    // Question-specific state
    const [questionPart, setQuestionPart] = useState<'find_note' | 'identify_root'>('find_note');
    const [selectedRootKey, setSelectedRootKey] = useState<MusicKey | null>(null);
    const [foundNotes, setFoundNotes] = useState<string[]>([]);
    const [incorrectNoteFeedback, setIncorrectNoteFeedback] = useState<string | null>(null);
    const [hadMistakeThisQuestion, setHadMistakeThisQuestion] = useState(false);
  
    // Beat system state
    const [beats, setBeats] = useState(settings.totalBeats);
    const [questionBeatTimer, setQuestionBeatTimer] = useState(QUESTION_BEAT_LIMIT);
    const [currentBpm, setCurrentBpm] = useState(settings.bpm);
    const [correctAnswersInLevel, setCorrectAnswersInLevel] = useState(0);
  
    // Visual Effect States
    const [isPerfectPulse, setIsPerfectPulse] = useState(false);
    const [bpmIncreasePulse, setBpmIncreasePulse] = useState(false);

    const { playNote, stopNote } = useSustainedNote(settings.instrument);
    const t = createTranslator(settings.language);
    const HINT_COST = 5;

    const memoizedRhythmBar = useMemo(() => (
        <RhythmBar key={currentBpm} bpm={currentBpm} isActive={quizPhase === 'active' && gameState === 'playing'} />
    ), [currentBpm, quizPhase, gameState]);

    // Reset for new questions
    useEffect(() => {
        setGameState('playing');
        setFeedbackDetails(null);
        setFeedbackQuestion(null);
        setFoundNotes([]);
        setQuestionPart('find_note');
        setSelectedRootKey(null);
        setHadMistakeThisQuestion(false);
        setQuestionBeatTimer(QUESTION_BEAT_LIMIT);
    }, [currentQuestion]);

    const activeQuestion = feedbackQuestion || currentQuestion;
    const isMultiNoteQuestion = activeQuestion?.correctAnswers.length > 1;

    const scale: Scale | null = useMemo(() => {
        if (!activeQuestion) return null;
        return getScale(activeQuestion.key, activeQuestion.scaleType);
    }, [activeQuestion]);

    const handleSingleNoteCorrect = useCallback(() => {
        const isPerfect = !hadMistakeThisQuestion && questionBeatTimer > (QUESTION_BEAT_LIMIT / 2);
        const beatAward = isPerfect ? settings.beatAward * 2 : settings.beatAward;

        if (isPerfect) {
            setIsPerfectPulse(true);
            setTimeout(() => setIsPerfectPulse(false), 1500);
        }
        
        playCorrectSound();
        setScore(s => s + 1);
        setBeats(b => b + beatAward);
        setScoreChange({ value: beatAward, id: Date.now() });
        
        const newCorrectCount = correctAnswersInLevel + 1;
        setCorrectAnswersInLevel(newCorrectCount);

        if (settings.drillMode === 'BPM Challenge' && newCorrectCount > 0 && newCorrectCount % BPM_INCREASE_THRESHOLD === 0) {
            setCurrentBpm(bpm => bpm + BPM_INCREMENT);
            setBpmIncreasePulse(true);
            setTimeout(() => setBpmIncreasePulse(false), 1000);
        }
    }, [settings, hadMistakeThisQuestion, questionBeatTimer, correctAnswersInLevel]);

    const handleSingleNoteIncorrect = useCallback(() => {
        stopNote();
        playIncorrectSound();
        playVibration(VIBRATION_PATTERNS.INCORRECT);
        setBeats(b => Math.max(0, b - settings.beatPenalty));
        setScoreChange({ value: -settings.beatPenalty, id: Date.now() });
        setHadMistakeThisQuestion(true);
    }, [settings.beatPenalty, stopNote]);

    const showFeedbackAndMoveNext = useCallback((isCorrect: boolean, playedUniqueNote: string) => {
        setFeedbackQuestion(currentQuestion);
        setGameState('feedback');
        setFeedbackDetails({ status: isCorrect ? 'correct' : 'incorrect', playedNote: playedUniqueNote, correctAnswers: getUniqueAnswersForQuestion(currentQuestion) });
        setTimeout(() => goToNextQuestion(), 1500);
    }, [currentQuestion, goToNextQuestion]);

    const handleStandardAnswer = useCallback((playedUniqueNote: string, playedNoteName: Note) => {
        const answers = getUniqueAnswersForQuestion(currentQuestion);
        const areAnswersOctaveSpecific = answers.length > 0 && /\d/.test(answers[0]);
        const isCorrect = areAnswersOctaveSpecific
            ? answers.includes(playedUniqueNote)
            : answers.includes(playedNoteName);
            
        onUpdatePerformance({ ...currentQuestion, isCorrect, drillMode: settings.drillMode });

        if (isCorrect) handleSingleNoteCorrect();
        else handleSingleNoteIncorrect();
        
        showFeedbackAndMoveNext(isCorrect, playedUniqueNote);
    }, [currentQuestion, onUpdatePerformance, settings.drillMode, handleSingleNoteCorrect, handleSingleNoteIncorrect, showFeedbackAndMoveNext]);

    const handleMultiNoteAnswer = useCallback((playedUniqueNote: string, playedNoteName: Note) => {
        if (incorrectNoteFeedback) return;
        
        const expectedAnswers = getUniqueAnswersForQuestion(currentQuestion);
        const areAnswersOctaveSpecific = expectedAnswers.length > 0 && /\d/.test(expectedAnswers[0]);
        const isCorrectNote = areAnswersOctaveSpecific ? expectedAnswers.includes(playedUniqueNote) : expectedAnswers.includes(playedNoteName);

        if (isCorrectNote) {
            const noteToAdd = areAnswersOctaveSpecific ? playedUniqueNote : playedNoteName;
            if (foundNotes.includes(noteToAdd)) return;

            const newFoundNotes = [...foundNotes, noteToAdd];
            setFoundNotes(newFoundNotes);
            playCorrectSound();
            
            if (new Set(newFoundNotes).size === new Set(expectedAnswers).size) {
                onUpdatePerformance({ ...currentQuestion, isCorrect: !hadMistakeThisQuestion, drillMode: settings.drillMode });
                handleSingleNoteCorrect();
                showFeedbackAndMoveNext(true, playedUniqueNote);
            }
        } else {
            setIncorrectNoteFeedback(playedUniqueNote);
            setTimeout(() => setIncorrectNoteFeedback(null), 500);
            handleSingleNoteIncorrect();
        }
    }, [incorrectNoteFeedback, currentQuestion, foundNotes, onUpdatePerformance, hadMistakeThisQuestion, settings.drillMode, handleSingleNoteCorrect, showFeedbackAndMoveNext, handleSingleNoteIncorrect]);
    
    const handleScaleDetectiveAnswer = useCallback((playedUniqueNote: string) => {
        if (questionPart !== 'find_note') return;

        const answers = getUniqueAnswersForQuestion(currentQuestion);
        const isCorrect = answers.includes(playedUniqueNote);

        setFeedbackQuestion(currentQuestion);
        setGameState('feedback');
        if (isCorrect) {
            playCorrectSound();
            setFoundNotes([playedUniqueNote]);
            setFeedbackDetails({ status: 'found', playedNote: playedUniqueNote, correctAnswers: answers });
            setTimeout(() => {
                setQuestionPart('identify_root');
                setFeedbackDetails(null);
                setFeedbackQuestion(null);
                setGameState('playing');
                setQuestionBeatTimer(QUESTION_BEAT_LIMIT);
            }, 1000);
        } else {
            handleSingleNoteIncorrect();
            setFeedbackDetails({ status: 'incorrect', playedNote: playedUniqueNote, correctAnswers: answers });
            setTimeout(() => {
                setGameState('playing');
                setFeedbackDetails(null);
                setFeedbackQuestion(null);
                setQuestionBeatTimer(QUESTION_BEAT_LIMIT);
            }, 1000);
        }
    }, [questionPart, currentQuestion, handleSingleNoteIncorrect]);

    const handleRootKeySelection = useCallback((selectedKey: MusicKey) => {
        if (gameState !== 'playing' || questionPart !== 'identify_root') return;
        
        setSelectedRootKey(selectedKey);
        const isCorrect = selectedKey === currentQuestion.key;
        onUpdatePerformance({ ...currentQuestion, isCorrect, drillMode: settings.drillMode });
        stopNote();

        if (isCorrect) {
            setScore(s => s + 1);
            setBeats(b => b + settings.beatAward);
            setScoreChange({ value: settings.beatAward, id: Date.now() });
            playCorrectSound();
        } else {
            setBeats(b => Math.max(0, b - settings.beatPenalty));
            setScoreChange({ value: -settings.beatPenalty, id: Date.now() });
            playIncorrectSound();
            playVibration(VIBRATION_PATTERNS.INCORRECT);
        }
        setFeedbackDetails({ status: isCorrect ? 'correct' : 'incorrect', playedNote: null, correctAnswers: getUniqueAnswersForQuestion(currentQuestion) });
        setFeedbackQuestion(currentQuestion);
        setGameState('feedback');
        setTimeout(() => goToNextQuestion(), 1500);
    }, [gameState, currentQuestion, questionPart, onUpdatePerformance, settings, goToNextQuestion, stopNote]);

    const handleAnswer = useCallback(async (playedUniqueNote: string) => {
        if (gameState !== 'playing' || quizPhase !== 'active') return;
        
        const playedNoteName = getNoteFromUniqueId(playedUniqueNote);
        if (!playedNoteName) return;
        
        await playNote(playedUniqueNote);

        if (settings.drillMode === 'Scale Detective') handleScaleDetectiveAnswer(playedUniqueNote);
        else if (isMultiNoteQuestion) handleMultiNoteAnswer(playedUniqueNote, playedNoteName);
        else handleStandardAnswer(playedUniqueNote, playedNoteName);
    }, [gameState, quizPhase, settings.drillMode, isMultiNoteQuestion, playNote, handleScaleDetectiveAnswer, handleMultiNoteAnswer, handleStandardAnswer]);

    const handleAnswerWithSound = useCallback(async (playedUniqueNote: string) => {
        if (settings.inputMethod === 'Touch') {
            await playNoteSound(playedUniqueNote, settings.instrument);
        }
        await handleAnswer(playedUniqueNote);
    }, [handleAnswer, settings.inputMethod, settings.instrument]);
    
    useMidi(settings.inputMethod === 'MIDI', handleAnswer);
    useAudioPitch(settings.inputMethod === 'Mic', handleAnswer, settings.audioInputDeviceId, settings.micSensitivity, settings.micGain, settings.micCompressionThreshold, settings.micCompressionRatio);

    // BPM Timer
    useEffect(() => {
        if (gameState !== 'playing' || quizPhase !== 'active' || currentBpm === 0) return;
        const intervalTime = (60 / currentBpm) * 1000;
        const interval = setInterval(() => {
            playVibration(VIBRATION_PATTERNS.TICK);
            setBeats(b => {
                if (b - 1 <= 0) {
                    clearInterval(interval);
                    handleFinish(false, undefined, score);
                    return 0;
                }
                return b - 1;
            });
            
            setQuestionBeatTimer(t => {
                if (t - 1 <= 0) {
                    // Handle timeout logic
                    return QUESTION_BEAT_LIMIT;
                }
                return t - 1;
            });
        }, intervalTime);
        return () => clearInterval(interval);
    }, [gameState, quizPhase, currentBpm, handleFinish, score]);

    const healthPercent = (beats / settings.totalBeats) * 100;
    const isDanger = healthPercent < 25;
    const vignetteOpacity = healthPercent < 60 ? (1 - (healthPercent / 60)) * 0.8 : 0;
    
    const renderedInstrument = useMemo(() => {
        let correctNotes: string[] = [];
        let highlightedNotes: string[] = [];
        
        if (showHelp && scale) highlightedNotes.push(...scale.notes);
        if (isMultiNoteQuestion) correctNotes.push(...foundNotes);
        
        if (gameState === 'feedback' && feedbackDetails) {
            correctNotes.push(...feedbackDetails.correctAnswers);
        }

        if (settings.drillMode === 'Scale Detective' && activeQuestion?.contextNotes) {
            const isShowingFullScale = questionPart === 'identify_root' || (gameState === 'feedback' && feedbackDetails?.status === 'correct');
            const contextUnique = getUniqueAnswersForQuestion({ ...activeQuestion, correctAnswers: activeQuestion.contextNotes as Note[] });
            if (isShowingFullScale) {
                const allScaleNotes = getUniqueAnswersForQuestion({ ...activeQuestion, correctAnswers: [...activeQuestion.contextNotes, ...activeQuestion.correctAnswers] as Note[] });
                correctNotes.push(...allScaleNotes);
            } else {
                highlightedNotes.push(...contextUnique);
                if (feedbackDetails?.status === 'found' && feedbackDetails.playedNote) {
                     correctNotes.push(feedbackDetails.playedNote);
                }
            }
        }
        
        const commonProps = {
          onNotePlayed: handleAnswerWithSound,
          highlightedNotes: [...new Set(highlightedNotes)],
          correctNotes: [...new Set(correctNotes)],
          incorrectNote: incorrectNoteFeedback || (feedbackDetails?.status === 'incorrect' ? feedbackDetails.playedNote : null),
          labelMode: instrumentLabelMode,
          scale,
        };
        switch (settings.instrument) {
          case 'Piano': return <Piano {...commonProps} range={{ startMidi: 36, keyCount: 61 }} />;
          case 'Guitar':
          case 'Bass': return <Fretboard instrument={settings.instrument} {...commonProps} handedness={settings.handedness} />;
          default: return null;
        }
    }, [handleAnswerWithSound, incorrectNoteFeedback, showHelp, scale, gameState, isMultiNoteQuestion, foundNotes, feedbackDetails, settings, activeQuestion, questionPart, instrumentLabelMode]);

    const feedbackClass = gameState !== 'feedback' ? 'bg-black/30 border-transparent' : 
    (feedbackDetails?.status === 'correct' ? 'bg-green-500/20 border-green-500' : 
     feedbackDetails?.status === 'found' ? 'bg-sky-500/20 border-sky-500' : 
     'bg-red-500/20 border-red-500');

    return (
        <div className="relative z-10 flex flex-col w-full h-full">
            {memoizedRhythmBar}
            <div className={`vignette-overlay ${isDanger ? 'vignette-danger' : ''}`} style={{ '--opacity': vignetteOpacity } as React.CSSProperties}></div>
            {showHelp && scale && <HelpModal scale={scale} onClose={() => setShowHelp(false)} language={settings.language} />}
            
            <header className="grid grid-cols-3 items-center text-stone-300 flex-shrink-0">
                <div className="flex items-center gap-4">
                    <div className="font-bold text-base sm:text-lg text-stone-100">{t('score')}: {score}</div>
                    <div className={`text-2xl sm:text-3xl font-bold relative ${beats <= 10 ? 'text-red-500 animate-pulse' : 'text-orange-400'}`}>
                        {beats}<span className="text-sm sm:text-base font-normal text-stone-400 ml-1">{t('beats')}</span>
                        {scoreChange && <span key={scoreChange.id} className={`absolute -top-6 right-0 text-xl sm:text-2xl font-bold animate-float-up ${scoreChange.value > 0 ? 'text-green-400' : 'text-red-500'}`}>{scoreChange.value > 0 ? `+${scoreChange.value}` : scoreChange.value}</span>}
                    </div>
                </div>
                <div className="text-center">
                    <div className={`font-bold text-lg sm:text-xl text-fuchsia-400 transition-all duration-500 ${bpmIncreasePulse ? 'animate-bpm-pulse' : ''}`}>{currentBpm > 0 ? currentBpm : '--'}</div>
                    <div className="text-xs">{t('bpm')}</div>
                </div>
                <div className="flex gap-1 sm:gap-2 justify-end">
                    <button
                        onClick={() => {
                            if (beats > HINT_COST) {
                                setBeats(b => Math.max(0, b - HINT_COST));
                                setShowHelp(true);
                                playUIClick();
                            }
                        }}
                        title={t('hintShowScaleNotes', { cost: HINT_COST })}
                        disabled={beats <= HINT_COST}
                        className="bg-sky-600 hover:bg-sky-700 text-white p-2 rounded-full disabled:bg-stone-600 disabled:cursor-not-allowed"
                    >
                        <HelpIcon className="h-5 w-5" />
                    </button>
                    <button onClick={() => { setInstrumentLabelMode(p => p === 'notes' ? 'degrees' : 'notes'); playUIClick(); }} title="Toggle Note/Degree Labels" className={`p-2 rounded-full transition-colors ${instrumentLabelMode === 'degrees' ? 'bg-orange-500 text-white' : 'bg-stone-600 hover:bg-stone-500 text-stone-200'}`}><ToggleDegreesIcon className="h-5 w-5" /></button>
                    <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
                </div>
            </header>

            <div className="drill-layout flex-1 flex flex-col lg:flex-row gap-2 sm:gap-4 min-h-0 mt-2 sm:mt-4">
                <div className="instrument-panel relative flex-1 flex flex-col items-center justify-center min-h-0 min-w-0 lg:order-1 overflow-hidden rounded-lg">
                    {currentBpm > 0 && <WarpSpeedBackground bpm={currentBpm} />}
                    <div className="relative z-10 w-full flex-1 flex items-center justify-center">{renderedInstrument}</div>
                </div>

                <div className="question-panel flex flex-col gap-2 sm:gap-4 lg:w-1/3 lg:max-w-sm lg:order-2">
                    <div className={`prompt-container text-center p-2 sm:p-4 rounded-lg border transition-colors duration-300 relative overflow-hidden flex-1 flex flex-col justify-center ${feedbackClass}`}>
                        <h3 className="text-base sm:text-lg font-bold text-stone-300 mb-2 sm:mb-4">{t(settings.drillMode as TKey)}</h3>
                        <p className={`text-xl sm:text-2xl font-semibold text-stone-100 min-h-[40px] flex items-center justify-center transition-all duration-500 ${isPerfectPulse ? 'animate-perfect-pulse' : ''}`}>{activeQuestion.prompt}</p>
                        {isMultiNoteQuestion && gameState === 'playing' && <div className="text-sm text-stone-300 mt-2">{t('found')} {foundNotes.length} {t('of')} {activeQuestion.correctAnswers.length}</div>}
                    </div>
                    {settings.drillMode === 'Scale Detective' && questionPart === 'identify_root' && gameState === 'playing' && (
                        <div className="actions-container grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-3 gap-1 sm:gap-2">
                            {MUSIC_KEYS.map(key => <button key={key} onClick={() => { handleRootKeySelection(key); playUIClick(); }} className="py-2 sm:py-3 px-2 rounded-md font-semibold transition-colors duration-200 bg-stone-800 hover:bg-stone-700 text-white">{key}</button>)}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StandardDrill;
