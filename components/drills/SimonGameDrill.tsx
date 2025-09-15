import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DrillComponentProps } from '../../types';
import { getNoteFromUniqueId } from '../../services/music';
import { playCorrectSound, playIncorrectSound, playNoteSound, playUIClick } from '../../services/sound';
import { playVibration, VIBRATION_PATTERNS } from '../../services/haptics';
import { createTranslator } from '../../services/translations';
import { useMidi } from '../../hooks/useMidi';
import { useAudioPitch } from '../../hooks/useAudioPitch';
import { Piano } from '../Piano';
import { QuitIcon, HelpIcon } from '../Icons';

/**
 * SimonGameDrill: Handles the 'Simon Memory Game' drill.
 */
const SimonGameDrill: React.FC<DrillComponentProps> = ({ settings, userData, onUpdatePerformance, handleFinish, currentQuestion, onQuit }) => {
    const [sequence, setSequence] = useState<string[]>([]);
    const [playerTurn, setPlayerTurn] = useState(false);
    const [playerSequence, setPlayerSequence] = useState<string[]>([]);
    const [gameState, setGameState] = useState<'memorize' | 'playing' | 'gameover'>('memorize');
    const [level, setLevel] = useState(1);
    const t = createTranslator(settings.language);
    const HINT_COST = 1;

    const scaleNotes = useMemo(() => currentQuestion.correctAnswers, [currentQuestion]);

    const replaySequence = useCallback(() => {
        let delay = 100;
        sequence.forEach(note => {
            setTimeout(() => playNoteSound(note, 'Piano'), delay);
            delay += 500;
        });
    }, [sequence]);

    useEffect(() => {
        if (gameState === 'memorize') {
            setPlayerTurn(false);
            const newSequence = [...sequence];
            const nextNote = scaleNotes[Math.floor(Math.random() * scaleNotes.length)];
            newSequence.push(nextNote);
            setSequence(newSequence);
            
            let delay = 500;
            newSequence.forEach(note => {
                setTimeout(() => playNoteSound(note, 'Piano'), delay);
                delay += 500;
            });

            setTimeout(() => {
                setPlayerTurn(true);
                setGameState('playing');
                setPlayerSequence([]);
            }, delay);
        }
    }, [gameState, scaleNotes, sequence]);

    const handleAnswer = useCallback(async (playedUniqueNote: string) => {
        if (!playerTurn || gameState !== 'playing') return;
        
        const playedNoteName = getNoteFromUniqueId(playedUniqueNote);
        if (!playedNoteName) return;
        
        await playNoteSound(playedNoteName, 'Piano');
        const newPlayerSequence = [...playerSequence, playedNoteName];
        setPlayerSequence(newPlayerSequence);
        
        const currentIdx = newPlayerSequence.length - 1;
        if (sequence[currentIdx] !== playedNoteName) {
            playIncorrectSound();
            playVibration(VIBRATION_PATTERNS.INCORRECT);
            setGameState('gameover');
            handleFinish(false, t('tryAgain'), level - 1);
            return;
        }

        onUpdatePerformance({ isCorrect: true, drillMode: settings.drillMode });

        if (newPlayerSequence.length === sequence.length) {
            playCorrectSound();
            setLevel(l => l + 1);
            setGameState('memorize');
        }
    }, [playerTurn, gameState, playerSequence, sequence, handleFinish, level, t, onUpdatePerformance, settings.drillMode]);

    const handleHint = useCallback(() => {
        if (level - 1 < HINT_COST || !playerTurn) return;
        setLevel(l => l - 1);
        replaySequence();
        playUIClick();
    }, [level, playerTurn, replaySequence]);

    useMidi(settings.inputMethod === 'MIDI', handleAnswer);
    useAudioPitch(settings.inputMethod === 'Mic', handleAnswer, settings.audioInputDeviceId, settings.micSensitivity, settings.micGain, settings.micCompressionThreshold, settings.micCompressionRatio);

    const renderedInstrument = useMemo(() => (
        <Piano onNotePlayed={handleAnswer} range={{ startMidi: 48, keyCount: 25 }} />
    ), [handleAnswer]);

    const promptText = gameState === 'memorize' ? t('memorizeRound', { level }) : t('playTheSequence', { played: playerSequence.length, total: sequence.length });

    return (
        <div className="flex flex-col w-full h-full items-center justify-start gap-4">
             <header className="w-full grid grid-cols-3 items-center text-stone-300 flex-shrink-0">
                <div className="flex gap-4 justify-start text-sm">
                    <p>{t('score')}: <span className="font-bold text-white">{level - 1}</span></p>
                    <p>{t('high')}: <span className="font-bold text-white">{userData.simonHighScore}</span></p>
                </div>
                <div className="text-center">
                    <div className="font-bold text-lg sm:text-xl text-fuchsia-400">{settings.bpm}</div>
                    <div className="text-xs">{t('bpm')}</div>
                </div>
                <div className="flex justify-end items-center gap-2">
                    <button
                        onClick={handleHint}
                        disabled={(level - 1) < HINT_COST || !playerTurn}
                        title={t('hintReplaySequence', { cost: HINT_COST, point: t('point')})}
                        className="bg-sky-600 hover:bg-sky-700 text-white p-2 rounded-full disabled:bg-stone-600 disabled:cursor-not-allowed"
                    >
                        <HelpIcon className="h-5 w-5" />
                    </button>
                    <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
                </div>
            </header>
            <div className="text-center">
                <h3 className="text-2xl font-bold">{t('Simon Memory Game')}</h3>
                <p className="text-lg">{promptText}</p>
            </div>
            <div className="flex-1 w-full flex items-center justify-center min-h-0">
                {renderedInstrument}
            </div>
        </div>
    );
};

export default SimonGameDrill;
