import React, { useCallback, useMemo } from 'react';
import { DrillComponentProps, Note } from '../../types';
import { useMidi } from '../../hooks/useMidi';
import { useAudioPitch } from '../../hooks/useAudioPitch';
import { useSustainedNote } from '../../hooks/useSustainedNote';
import { getNoteFromUniqueId } from '../../services/music';
import { playCorrectSound, playIncorrectSound, playNoteSound, playUIClick } from '../../services/sound';
import { playVibration, VIBRATION_PATTERNS } from '../../services/haptics';
import { createTranslator, TKey } from '../../services/translations';
import { Piano } from '../Piano';
import Fretboard from '../Fretboard';
import { QuitIcon } from '../Icons';

/**
 * NoteProfessorDrill: A guided, single-note identification lesson.
 */
const NoteProfessorDrill: React.FC<DrillComponentProps> = ({ settings, onUpdatePerformance, handleFinish, questions, currentQuestion, goToNextQuestion, onQuit }) => {
    const [feedbackNote, setFeedbackNote] = React.useState<string | null>(null);
    const [isIncorrect, setIsIncorrect] = React.useState(false);
    const { playNote, stopNote } = useSustainedNote(settings.instrument);
    const t = createTranslator(settings.language);

    const correctAnswers = useMemo(() => {
        const rootNote = currentQuestion.correctAnswers[0] as Note;
        if (settings.instrument === 'Piano') {
            return [`${rootNote}4`]; 
        }
        return [rootNote];
    }, [currentQuestion, settings.instrument]);

    const handleAnswer = useCallback(async (playedUniqueNote: string) => {
        if (feedbackNote) return;

        const playedNoteName = getNoteFromUniqueId(playedUniqueNote);
        const isCorrectNote = correctAnswers.some(answer => {
            if (settings.instrument === 'Piano') {
                return answer === playedUniqueNote;
            }
            return answer === playedNoteName;
        });

        setFeedbackNote(playedUniqueNote);
        onUpdatePerformance({ ...currentQuestion, isCorrect: isCorrectNote, drillMode: settings.drillMode });

        if (isCorrectNote) {
            setIsIncorrect(false);
            playCorrectSound();
            await playNote(playedUniqueNote);
            
            setTimeout(() => {
                stopNote();
                setFeedbackNote(null);
                if (currentQuestion.id === questions.length - 1) {
                    handleFinish(true);
                } else {
                    goToNextQuestion();
                }
            }, 1200);
        } else {
            setIsIncorrect(true);
            playIncorrectSound();
            playVibration(VIBRATION_PATTERNS.INCORRECT);
            setTimeout(() => {
                setFeedbackNote(null);
                setIsIncorrect(false);
            }, 500);
        }
    }, [correctAnswers, feedbackNote, playNote, stopNote, settings.instrument, settings.drillMode, onUpdatePerformance, currentQuestion, questions.length, handleFinish, goToNextQuestion]);
    
    const handleAnswerWithSound = useCallback(async (noteId: string) => {
        if (settings.inputMethod === 'Touch') {
            await playNoteSound(noteId, settings.instrument);
        }
        await handleAnswer(noteId);
    }, [handleAnswer, settings.inputMethod, settings.instrument]);
    
    useMidi(settings.inputMethod === 'MIDI', handleAnswer);
    useAudioPitch(settings.inputMethod === 'Mic', handleAnswer, settings.audioInputDeviceId, settings.micSensitivity, settings.micGain, settings.micCompressionThreshold, settings.micCompressionRatio);

    const renderedInstrument = useMemo(() => {
        const highlighted = isIncorrect ? [] : correctAnswers;
        
        const commonProps = {
            onNotePlayed: handleAnswerWithSound,
            highlightedNotes: highlighted,
            correctNotes: !isIncorrect && feedbackNote ? [feedbackNote] : [],
            incorrectNote: isIncorrect ? feedbackNote : null,
            scale: null,
            drillMode: settings.drillMode,
        };

        switch (settings.instrument) {
            case 'Piano': return <Piano {...commonProps} range={{ startMidi: 36, keyCount: 61 }} />;
            case 'Guitar': case 'Bass':
                return <Fretboard {...commonProps} instrument={settings.instrument} handedness={settings.handedness} labelMode="notes" />;
            default: return null;
        }
    }, [handleAnswerWithSound, correctAnswers, isIncorrect, feedbackNote, settings]);

    return (
        <div className="flex flex-col w-full h-full gap-2 sm:gap-4">
            <header className="grid grid-cols-3 items-center text-stone-300 flex-shrink-0">
                <div className="font-bold text-base sm:text-lg text-stone-100">
                    {currentQuestion.id + 1} / {questions.length}
                </div>
                <div className="text-center">
                    <div className="text-xs">{t(settings.drillMode as TKey)}</div>
                </div>
                <div className="flex justify-end">
                    <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
                </div>
            </header>
            <div className="drill-layout flex-1 flex flex-col lg:flex-row gap-2 sm:gap-4 min-h-0">
                <div className="instrument-panel relative flex-1 flex flex-col items-center justify-center min-h-0 min-w-0 lg:order-1 overflow-hidden rounded-lg">
                    {renderedInstrument}
                </div>
                <div className="question-panel flex flex-col gap-2 sm:gap-4 lg:w-1/3 lg:max-w-sm lg:order-2">
                    <div className="prompt-container text-center p-2 sm:p-4 rounded-lg border border-transparent bg-black/30 flex-1 flex flex-col justify-center">
                        <p className="text-lg sm:text-xl font-semibold text-stone-100 min-h-[40px] flex items-center justify-center">
                            {currentQuestion.prompt}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NoteProfessorDrill;
