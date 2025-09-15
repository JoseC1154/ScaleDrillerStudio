import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { DrillComponentProps, Note } from '../../types';
import { CIRCLE_OF_FIFTHS_NOTES as C5_NOTES } from '../../constants';
import { playNoteSound, playIncorrectSound, playCosmicLockSound, playStargateActivateSound, playGateRotationSound, playUIClick, playLevelUpSound, playMetronomeSound } from '../../services/sound';
import { playVibration, VIBRATION_PATTERNS } from '../../services/haptics';
import { createTranslator } from '../../services/translations';
import { QuitIcon } from '../Icons';
import WarpSpeedBackground from '../WarpSpeedBackground';

const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
};

type Shape = 'triangle' | 'zigzag' | 'wave' | 'notch' | 'spiral';
const SHAPE_ORDER: Shape[] = ['triangle', 'zigzag', 'wave', 'notch', 'spiral'];
const getShapeForConnection = (noteIndex: number): Shape => SHAPE_ORDER[noteIndex % SHAPE_ORDER.length];

const ShapeIcon: React.FC<{ shape: Shape, type: 'socket' | 'edge', className?: string, withArc?: boolean }> = ({ shape, type, className, withArc = false }) => {
    let pathData = '';
    const stroke = type === 'socket' ? '#f87171' : '#67e8f9';
    const fill = type === 'socket' ? 'none' : stroke;
    switch (shape) {
        case 'triangle': pathData = 'M 2 13 L 8 7 L 14 13 Z'; break;
        case 'zigzag': pathData = 'M 2 13 L 5 7 L 8 13 L 11 7 L 14 13'; break;
        case 'wave': pathData = 'M 2 13 Q 8 4, 14 13'; break;
        case 'notch': pathData = 'M 2 13 L 5 13 L 8 7 L 11 13 L 14 13'; break;
        case 'spiral': pathData = 'M 8,10 a 4,4 0 1,1 0,0.1'; break;
    }
    const ringPathData = `M 2 32 A 8 8 0 0 1 14 32`;
    return (
        <svg viewBox="0 0 16 38" className={className} strokeWidth="1.5" fill={fill} stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
            <path d={pathData} />
            {withArc && <path d={ringPathData} fill="none" stroke={stroke} />}
        </svg>
    );
};

const StargatePiece: React.FC<{
    note: Note;
    angle: number;
    isCorrectlyPlaced: boolean;
    isIncorrectlyPlaced: boolean;
    leftShape: Shape;
    rightShape: Shape;
}> = ({ note, angle, isCorrectlyPlaced, isIncorrectlyPlaced, leftShape, rightShape }) => {
    const radius = 100;
    const innerRadius = 60;
    const wedgeAngle = 30 * (Math.PI / 180);
    const startAngle = angle * (Math.PI / 180) - wedgeAngle / 2;
    const endAngle = angle * (Math.PI / 180) + wedgeAngle / 2;

    const p1 = { x: Math.cos(startAngle) * innerRadius, y: Math.sin(startAngle) * innerRadius };
    const p2 = { x: Math.cos(startAngle) * radius, y: Math.sin(startAngle) * radius };
    const p3 = { x: Math.cos(endAngle) * radius, y: Math.sin(endAngle) * radius };
    const p4 = { x: Math.cos(endAngle) * innerRadius, y: Math.sin(endAngle) * innerRadius };

    const pathData = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} A ${radius} ${radius} 0 0 1 ${p3.x} ${p3.y} L ${p4.x} ${p4.y} A ${innerRadius} ${innerRadius} 0 0 0 ${p1.x} ${p1.y} Z`;
    
    const textAngle = angle;
    const textRadius = (radius + innerRadius) / 2;
    const textPos = { x: Math.cos(textAngle * Math.PI / 180) * textRadius, y: Math.sin(textAngle * Math.PI / 180) * textRadius };

    let animationClass = '';
    if(isCorrectlyPlaced) animationClass = 'animate-piece-lock-in';
    if(isIncorrectlyPlaced) animationClass = 'animate-piece-fall-away';

    const shapeRadius = (radius + innerRadius) / 1.7;
    const rightAngleRad = (angle + 12) * (Math.PI / 180);
    const rightPos = { x: Math.cos(rightAngleRad) * shapeRadius, y: Math.sin(rightAngleRad) * shapeRadius };
    const leftAngleRad = (angle - 12) * (Math.PI / 180);
    const leftPos = { x: Math.cos(leftAngleRad) * shapeRadius, y: Math.sin(leftAngleRad) * shapeRadius };

    const ringRadius = 96;
    const ringPathData = `M ${Math.cos(startAngle) * ringRadius} ${Math.sin(startAngle) * ringRadius} A ${ringRadius} ${ringRadius} 0 0 1 ${Math.cos(endAngle) * ringRadius} ${Math.sin(endAngle) * ringRadius}`;

    return (
        <g className={animationClass}>
            <path
                d={pathData}
                fill={'#0ea5e9'}
                stroke={'#67e8f9'}
                strokeWidth="1"
                style={{
                    filter: 'drop-shadow(0 0 5px #0ea5e9)',
                    transition: 'all 0.3s'
                }}
            />
            <path
                d={ringPathData}
                fill="none"
                stroke="#67e8f9"
                strokeWidth="1"
                style={{
                    filter: 'drop-shadow(0 0 2px #67e8f9)',
                    opacity: 1,
                    transition: 'opacity 0.3s, filter 0.3s',
                }}
            />
            <text
                x={textPos.x}
                y={textPos.y}
                dy="0.35em"
                transform={`rotate(${textAngle + 90} ${textPos.x} ${textPos.y})`}
                textAnchor="middle"
                fill={'white'}
                fontSize="12"
                fontWeight="bold"
            >
                {note}
            </text>
            <>
                <foreignObject x={rightPos.x - 12} y={rightPos.y - 12} width="24" height="24" transform={`rotate(${angle + 12 + 90} ${rightPos.x} ${rightPos.y})`}>
                    <ShapeIcon shape={rightShape} type="edge" className="w-full h-full" />
                </foreignObject>
                <foreignObject x={leftPos.x - 12} y={leftPos.y - 12} width="24" height="24" transform={`rotate(${angle - 12 + 90} ${leftPos.x} ${leftPos.y})`}>
                     <ShapeIcon shape={leftShape} type="socket" className="w-full h-full" />
                </foreignObject>
            </>
        </g>
    );
};

const LocatorTriangle: React.FC = () => (
    <svg viewBox="0 0 100 100" className="w-full h-full">
        <polygon points="50,85 15,15 85,15" fill="rgba(14, 165, 233, 0.1)" stroke="#67e8f9" strokeWidth="3" strokeLinejoin="round" />
    </svg>
);


const GlowingCenterOrb: React.FC<{ bpm: number }> = ({ bpm }) => (
    <div className="absolute w-24 h-24 animate-crystal-pulse" style={{ animationDuration: `${60000 / Math.max(bpm, 30)}ms` }}>
        <div className="w-full h-full rounded-full bg-cyan-900/50" style={{ boxShadow: 'inset 0 0 10px #0ea5e9' }}></div>
    </div>
);


const StargateDrill: React.FC<DrillComponentProps> = ({ handleFinish, onQuit, userData, onUserDataUpdate }) => {
    // Game State
    const [level, setLevel] = useState(userData.stargateCurrentLevel || 1);
    const [phase, setPhase] = useState<'playing' | 'won' | 'lost'>('playing');
    const [beats, setBeats] = useState(999);
    const [currentBpm, setCurrentBpm] = useState(0);
    const [direction, setDirection] = useState<'clockwise' | 'counter-clockwise'>('clockwise');
    
    // Puzzle State
    const [placedNotes, setPlacedNotes] = useState<Note[]>(['C']);
    const [unplacedNotes, setUnplacedNotes] = useState<Note[]>(() => shuffleArray(C5_NOTES.filter(n => n !== 'C')));
    const [hiddenButtons, setHiddenButtons] = useState<Set<Note>>(new Set());
    const [hiddenPlacedNotes, setHiddenPlacedNotes] = useState<Set<Note>>(new Set());
    const [questionNote, setQuestionNote] = useState<Note | null>(null);

    // UI/Feedback State
    const [rotation, setRotation] = useState(0);
    const [streak, setStreak] = useState(0);
    const [feedback, setFeedback] = useState<{ note: Note, status: 'correct' | 'incorrect' } | null>(null);
    const [levelUpAnimation, setLevelUpAnimation] = useState(false);
    const beatCounterRef = useRef(0);
    const t = createTranslator('en'); // This drill has minimal text, no need for language prop

    const hideRandomButton = useCallback(() => {
        setHiddenButtons(prevHidden => {
            const notesToHideFrom = unplacedNotes.filter(n => !prevHidden.has(n) && n !== questionNote);
            if (notesToHideFrom.length > 0) {
                const noteToHide = notesToHideFrom[Math.floor(Math.random() * notesToHideFrom.length)];
                return new Set(prevHidden).add(noteToHide);
            }
            return prevHidden;
        });
    }, [unplacedNotes, questionNote]);

    const resetForNextLevel = useCallback((nextLevel: number) => {
        setPlacedNotes(['C']);
        const newUnplaced = shuffleArray(C5_NOTES.filter(n => n !== 'C'));
        setUnplacedNotes(newUnplaced);
        setRotation(0);
        setStreak(0);
        setFeedback(null);
        setPhase('playing');
        beatCounterRef.current = 0;
        setHiddenPlacedNotes(new Set());

        if (nextLevel === 1) {
            setCurrentBpm(0);
            setBeats(999);
            setHiddenButtons(new Set());
            setQuestionNote(null);
            setDirection('clockwise');
        } else {
            const newBpm = Math.min(150, 60 + (nextLevel - 2) * 10);
            setCurrentBpm(newBpm);
            if (nextLevel === 2) {
                setBeats(60);
            } else {
                setBeats(prev => prev + 15);
            }

            if (nextLevel >= 5) {
                const notesToHideCount = Math.min(newUnplaced.length - 2, Math.floor((nextLevel - 4) * 1.5));
                const notesToHide = newUnplaced.slice(0, notesToHideCount);
                setHiddenButtons(new Set(notesToHide));
            } else {
                setHiddenButtons(new Set());
            }

            if (nextLevel >= 6) {
                const availableForQuestion = newUnplaced.filter(n => !hiddenButtons.has(n));
                setQuestionNote(availableForQuestion.length > 0 ? availableForQuestion[Math.floor(Math.random() * availableForQuestion.length)] : null);
            } else {
                setQuestionNote(null);
            }

            if (nextLevel >= 18) {
                setDirection(Math.random() > 0.5 ? 'clockwise' : 'counter-clockwise');
            } else if (nextLevel >= 13) {
                setDirection('counter-clockwise');
            } else {
                setDirection('clockwise');
            }
        }
    }, [setPlacedNotes, setUnplacedNotes, setRotation, setStreak, setHiddenButtons, setBeats, setCurrentBpm, setQuestionNote, setDirection, setPhase]);

    useEffect(() => {
        resetForNextLevel(level);
    }, [level, resetForNextLevel]);
    
    useEffect(() => {
        if (phase !== 'playing' || level < 2 || currentBpm === 0) return;
        
        const intervalTime = (60 / currentBpm) * 1000;
        const interval = setInterval(() => {
            playMetronomeSound();
            setBeats(b => {
                const newBeats = b - 1;
                if (newBeats <= 0) {
                    clearInterval(interval);
                    setPhase('lost');
                    setTimeout(() => handleFinish(false, undefined, level), 2000);
                    return 0;
                }
                return newBeats;
            });
            
            const beatsPassed = beatCounterRef.current + 1;
            beatCounterRef.current = beatsPassed;
            
            const buttonDisappearanceRate = level >= 17 ? 5 : 10;
            if (level >= 8 && beatsPassed % buttonDisappearanceRate === 0) {
                hideRandomButton();
            }
            
            if (level >= 5 && beatsPassed % 5 === 0) {
                setHiddenPlacedNotes(prevHidden => {
                    const eligibleToHide = placedNotes.filter(n => 
                        n !== 'C' && 
                        n !== placedNotes[placedNotes.length - 1] &&
                        !prevHidden.has(n)
                    );
                    if (eligibleToHide.length > 0) {
                        const noteToHide = eligibleToHide[Math.floor(Math.random() * eligibleToHide.length)];
                        return new Set(prevHidden).add(noteToHide);
                    }
                    return prevHidden;
                });
            }

        }, intervalTime);
        return () => clearInterval(interval);
    }, [phase, level, currentBpm, handleFinish, hideRandomButton, placedNotes]);

    const nextNoteToPlace = useMemo(() => {
        if (phase !== 'playing') return null;
        if (level >= 6 && questionNote) return questionNote;
        
        const lastPlacedIndex = C5_NOTES.indexOf(placedNotes[placedNotes.length - 1]);
        if (direction === 'counter-clockwise') {
            return C5_NOTES[(lastPlacedIndex - 1 + C5_NOTES.length) % C5_NOTES.length];
        }
        return C5_NOTES[(lastPlacedIndex + 1) % C5_NOTES.length];
    }, [phase, level, questionNote, placedNotes, direction]);
    

    const handlePieceSelect = useCallback((selectedNote: Note) => {
        if (feedback || phase !== 'playing' || !nextNoteToPlace) return;

        const isCorrect = selectedNote === nextNoteToPlace;
        setFeedback({ note: selectedNote, status: isCorrect ? 'correct' : 'incorrect' });

        if (isCorrect) {
            playCosmicLockSound();
            playNoteSound(selectedNote, 'Piano');
            
            const newPlaced = [...placedNotes, selectedNote];
            setPlacedNotes(newPlaced);
            
            const newUnplaced = unplacedNotes.filter(n => n !== selectedNote);
            setUnplacedNotes(newUnplaced);

            if (newPlaced.length < C5_NOTES.length) {
                setRotation(r => r + (direction === 'clockwise' ? -30 : 30));
                playGateRotationSound();
            }

            if (level >= 6 && newUnplaced.length > 0) {
                const availableForQuestion = newUnplaced.filter(n => !hiddenButtons.has(n));
                setQuestionNote(availableForQuestion.length > 0 ? availableForQuestion[Math.floor(Math.random() * availableForQuestion.length)] : null);
            }

            const newStreak = streak + 1;
            setStreak(newStreak);
            if(newStreak > 2 && newStreak % 3 === 0) setBeats(b => b + newStreak);

            if (newPlaced.length === C5_NOTES.length) {
                const nextLevel = level + 1;
                if (nextLevel > 20) {
                    setPhase('won');
                    playStargateActivateSound();
                    setTimeout(() => handleFinish(true, "Stargate Activated!", 20), 2000);
                } else {
                    onUserDataUpdate({ ...userData, stargateCurrentLevel: nextLevel });
                    setLevelUpAnimation(true);
                    playLevelUpSound();
                    setTimeout(() => {
                        setLevelUpAnimation(false);
                        setLevel(nextLevel);
                    }, 1500);
                }
            }
        } else {
            playIncorrectSound();
            playVibration(VIBRATION_PATTERNS.INCORRECT);
            setStreak(0);
            if (level > 1) setBeats(b => Math.max(0, b - 3));
            if (level >= 9) hideRandomButton();
        }

        setTimeout(() => setFeedback(null), 800);
    }, [feedback, phase, nextNoteToPlace, streak, placedNotes, unplacedNotes, level, handleFinish, hideRandomButton, direction, hiddenButtons, onUserDataUpdate, userData]);
    
    const isDanger = level > 1 && beats <= 20;
    const healthPercent = level > 1 ? (beats / (30 + (level - 1) * 10)) * 100 : 100;
    const vignetteOpacity = level > 1 && healthPercent < 60 ? (1 - (healthPercent / 60)) * 0.8 : 0;
    
    const lastPlacedNoteIndex = C5_NOTES.indexOf(placedNotes[placedNotes.length - 1]);
    const requiredSocketShape = getShapeForConnection(direction === 'clockwise' ? lastPlacedNoteIndex : (lastPlacedNoteIndex - 1 + 12) % 12);

    const displayedUnplacedNotes = useMemo(() => {
        return unplacedNotes.filter(n => !hiddenButtons.has(n));
    }, [unplacedNotes, hiddenButtons]);

    return (
        <div className="w-full h-full flex flex-col items-center justify-center relative bg-black overflow-hidden">
            <div className={`vignette-overlay ${isDanger ? 'vignette-danger' : ''}`} style={{ '--opacity': vignetteOpacity } as React.CSSProperties}></div>
            <div className="absolute inset-0 bg-gradient-to-br from-gray-900 to-indigo-900 z-0 opacity-50"></div>
            <WarpSpeedBackground bpm={currentBpm} />
            {phase === 'won' && <div className="absolute inset-0 bg-white rounded-full animate-supernova-burst z-50"></div>}

            <header className="absolute top-4 w-full px-4 flex justify-between items-center z-20">
                <div className="text-center">
                    <div className={`text-3xl font-bold ${isDanger ? 'text-red-500 animate-pulse' : 'text-orange-400'}`}>{level > 1 ? beats : '∞'}</div>
                    <div className="text-xs">{t('beats')}</div>
                </div>
                <div className="text-center">
                    <div className={`text-2xl font-bold text-stone-100 ${levelUpAnimation ? 'animate-level-up text-yellow-300' : ''}`}>{levelUpAnimation ? t('levelUp') : `${t('level')} ${level}`}</div>
                    <div className="text-lg font-bold text-cyan-300">Streak: {streak}</div>
                </div>
                <div className="flex items-center gap-4">
                    <div className="text-center">
                        <div className="font-bold text-xl text-fuchsia-400">{currentBpm > 0 ? currentBpm : '--'}</div>
                        <div className="text-xs">{t('bpm')}</div>
                    </div>
                    <button onClick={() => { onQuit(); playUIClick(); }} title="Quit" className="bg-red-600/80 hover:bg-red-700 text-white p-2 rounded-full"><QuitIcon className="h-5 w-5" /></button>
                </div>
            </header>

            <div className={`relative w-80 h-80 sm:w-96 sm:h-96 flex items-center justify-center transition-all duration-1000 ${phase === 'lost' ? 'animate-gate-fade-out' : ''}`}>
                 <div className="absolute top-0 w-8 h-8 sm:w-10 sm:h-10 transform -translate-y-[45%] z-30">
                    <div className="w-full h-full animate-crystal-pulse" style={{ animationDuration: `${60000 / Math.max(currentBpm, 30)}ms` }}>
                       <LocatorTriangle />
                    </div>
                </div>
                <div className="absolute w-full h-full rounded-full border-8 border-stone-600 bg-stone-800/50 shadow-2xl"></div>
                <div className={`absolute w-full h-full rounded-full border-4 border-cyan-400/80 transition-all duration-300 ${isDanger ? 'animate-gate-red-pulse' : ''}`}
                     style={{boxShadow: '0 0 10px 2px #0ea5e9, inset 0 0 10px 2px #0ea5e9'}}>
                </div>
                
                <GlowingCenterOrb bpm={currentBpm} />

                <div className="w-full h-full" style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 1s ease-in-out' }}>
                    <svg viewBox="-110 -110 220 220" className="w-full h-full">
                        {placedNotes.filter(note => !hiddenPlacedNotes.has(note)).map((note) => {
                            const noteIndex = C5_NOTES.indexOf(note);
                            const pieceAngle = (noteIndex * 30) - 90;
                            const rightShape = getShapeForConnection(noteIndex);
                            const leftShape = getShapeForConnection((noteIndex - 1 + 12) % 12);
                            
                            return (
                                <StargatePiece
                                    key={note}
                                    note={note}
                                    angle={pieceAngle}
                                    isCorrectlyPlaced={feedback?.status === 'correct' && feedback.note === note}
                                    isIncorrectlyPlaced={feedback?.status === 'incorrect' && feedback.note === note}
                                    leftShape={leftShape}
                                    rightShape={rightShape}
                                />
                            );
                        })}
                    </svg>
                </div>
            </div>

            <footer className="absolute bottom-4 w-full px-4 z-20">
                <div className="flex justify-center items-center mb-2 text-sm text-stone-300">
                    {level < 6 && <span>{t('matchThisShape')}</span>}
                    {level >= 6 && <span>{t('findTheNote')}: <b className="text-cyan-300 text-base">{nextNoteToPlace}</b></span>}
                    {level < 6 && <ShapeIcon shape={requiredSocketShape} type="edge" className="w-8 h-8 inline-block ml-2" withArc={true}/>}
                </div>
                <div className="grid grid-cols-6 md:grid-cols-12 gap-2">
                    {displayedUnplacedNotes.map(note => {
                         const noteIndex = C5_NOTES.indexOf(note);
                         const socketShape = getShapeForConnection(direction === 'clockwise' ? (noteIndex - 1 + 12) % 12 : noteIndex);
                        return (
                            <button
                                key={note}
                                onClick={() => handlePieceSelect(note)}
                                disabled={phase !== 'playing' || !!feedback}
                                className="py-2 px-1 rounded-lg font-bold text-lg flex flex-col items-center justify-center transition-colors duration-200 bg-stone-700/80 hover:bg-cyan-500/80 text-white disabled:opacity-50"
                            >
                                <ShapeIcon shape={socketShape} type="socket" className="w-6 h-6"/>
                                {level < 5 && note}
                            </button>
                        )
                    })}
                </div>
            </footer>
        </div>
    );
};

export default StargateDrill;