import React, { useState, useEffect, useCallback } from 'react';
import { DrillSettings, Question, UserData, DrillMode, DrillCompletionResult, QuizPhase, CompletionData } from '../types';
import { generateDrillQuestions } from '../services/music';
import PreQuizInfo from './PreQuizInfo';
import Countdown from './Countdown';
import { playUIClick } from '../services/sound';
import KeyConjurerFailureModal from './KeyConjurerFailureModal';
import { createTranslator } from '../services/translations';

// Dynamically import drill components
import KeyConjurerDrill from './drills/KeyConjurerDrill';
import NoteProfessorDrill from './drills/NoteProfessorDrill';
import SimonGameDrill from './drills/SimonGameDrill';
import ScaleSequencerDrill from './drills/ScaleSequencerDrill';
import DegreeDashDrill from './drills/DegreeDashDrill';
import StandardDrill from './drills/StandardDrill';
import StargateDrill from './drills/StargateDrill';

interface QuizProps {
  settings: DrillSettings;
  onQuit: () => void;
  userData: UserData;
  onUpdatePerformance: (update: any) => void;
  onDrillComplete: (result: DrillCompletionResult) => void;
  onToggleSkipPreDrillInfo: (drillMode: DrillMode, skip: boolean) => void;
  onUserDataUpdate: (newUserData: UserData) => void;
}

const Quiz: React.FC<QuizProps> = (props) => {
  const { settings, userData, onQuit, onDrillComplete, onToggleSkipPreDrillInfo, onUserDataUpdate } = props;
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [quizPhase, setQuizPhase] = useState<QuizPhase>('loading');
  const [completionData, setCompletionData] = useState<CompletionData | null>(null);
  const [showStudyModal, setShowStudyModal] = useState(false);

  const t = createTranslator(settings.language);

  const handleFinish = useCallback((success: boolean, customMessage?: string, scoreOverride?: number | string) => {
    if (settings.drillMode === 'Key Conjurer' && !success) {
      setShowStudyModal(true);
      return; 
    }

    let finalMessage = success ? (customMessage || t('drillComplete')) : t('beatsDropped');
    let finalScore = scoreOverride ?? currentQuestionIndex;
    let totalQuestions = questions.length;

    // FIX: Refactored logic to be clearer and corrected invalid translation key.
    let metricLabel = t('correct');
    if (settings.drillMode === 'Note Professor') metricLabel = t('notesLearned');
    if (settings.drillMode === 'ScaleSweeper') metricLabel = t('scalesSwept');
    if (settings.drillMode === 'Scale Sequencer') metricLabel = t('sequencesCompleted');
    if (['Degree Dash', 'Degree Dash Pro', 'Simon Memory Game'].includes(settings.drillMode)) metricLabel = t('roundsCleared');
    if (settings.drillMode === 'Stargate Circle of Fifths') metricLabel = t('level');
    if (settings.drillMode === 'Key Conjurer') metricLabel = t('level');
    
    setCompletionData({
        success,
        score: typeof finalScore === 'number' ? finalScore : 0,
        totalQuestions,
        finalMessage,
        completionMetric: { value: finalScore, label: metricLabel }
    });
    setQuizPhase('finished');
    onDrillComplete({ score: typeof finalScore === 'number' ? finalScore : 0, totalQuestions, level: settings.level, success, drillMode: settings.drillMode });
  }, [questions.length, settings.level, settings.drillMode, onDrillComplete, t, currentQuestionIndex]);

  const goToNextQuestion = useCallback(() => {
    const nextIndex = currentQuestionIndex + 1;
    if (nextIndex >= questions.length) {
        if (['Scale Detective', 'Note Professor'].includes(settings.drillMode)) {
            handleFinish(true);
        } else {
             handleFinish(true, "You've exhausted all the questions! Amazing!");
        }
    } else {
        setCurrentQuestionIndex(nextIndex);
    }
  }, [currentQuestionIndex, questions.length, settings.drillMode, handleFinish]);
  
  const handleTryAgain = useCallback(() => {
    playUIClick();
    let generatedQuestions = generateDrillQuestions(settings, userData.performance);
    setQuestions(generatedQuestions);
    setCurrentQuestionIndex(0);
    
    // If it's the Key Conjurer drill, always show the info screen.
    // For other drills, respect the user's "skip" preference.
    if (settings.drillMode === 'Key Conjurer') {
      setQuizPhase('info');
    } else {
      setQuizPhase(userData.preDrillInfoSeen[settings.drillMode] ? 'countdown' : 'info');
    }

    setCompletionData(null);
  }, [settings, userData]);

  const handleModalTryAgain = useCallback(() => {
    setShowStudyModal(false);
    handleTryAgain();
  }, [handleTryAgain]);

  // Initial setup effect
  useEffect(() => {
    // This initialization logic runs only when the `settings` prop changes,
    // preventing the drill from resetting on every answer (which updates userData).
    let generatedQuestions = generateDrillQuestions(settings, userData.performance);
    setQuestions(generatedQuestions);
    setCurrentQuestionIndex(0);
    
    if (settings.drillMode === 'Key Conjurer') {
      setQuizPhase('info');
    } else {
      setQuizPhase(userData.preDrillInfoSeen[settings.drillMode] ? 'countdown' : 'info');
    }
    setCompletionData(null);
    setShowStudyModal(false);
  }, [settings]);

  if (quizPhase === 'loading' || questions.length === 0) {
    return <div className="text-center p-8">{t('loading')}</div>;
  }
  
  if (quizPhase === 'info') {
    return <PreQuizInfo drillMode={settings.drillMode} onReady={() => setQuizPhase('countdown')} onSkipChange={(skip) => onToggleSkipPreDrillInfo(settings.drillMode, skip)} language={settings.language} />;
  }

  if (quizPhase === 'countdown' || quizPhase === 'intermission') {
    return <Countdown onComplete={() => setQuizPhase('active')} />;
  }
  
  if (quizPhase === 'transition') {
      return <Countdown message={t('ready')} onComplete={() => setQuizPhase('active')} />;
  }
  
  if (quizPhase === 'finished' && completionData) {
    return (
      <div className="bg-stone-900/70 backdrop-blur-lg border border-stone-700/50 p-8 rounded-xl text-center shadow-2xl w-full max-w-md">
        <h2 className={`text-3xl font-bold mb-2 ${completionData.success ? 'text-green-400' : 'text-red-500'}`}>{completionData.finalMessage}</h2>
        {completionData.completionMetric && (
          <div className="text-xl mb-4 text-stone-200">{`${t('score')}: `}<span className="text-orange-400 font-bold">{completionData.completionMetric.value}</span> {completionData.completionMetric.label}</div>
        )}
        <div className="mt-8 flex flex-col sm:flex-row gap-4">
            <button onClick={handleTryAgain} className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 px-6 rounded-lg">{t('tryAgain')}</button>
            <button onClick={onQuit} className="flex-1 bg-stone-600 hover:bg-stone-500 text-white font-bold py-3 px-6 rounded-lg">{t('mainMenu')}</button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const drillProps = { ...props, quizPhase, setQuizPhase, handleFinish, questions, currentQuestion, goToNextQuestion, onUserDataUpdate };

  const renderDrill = () => {
    switch (settings.drillMode) {
        case 'Key Conjurer':
            return <KeyConjurerDrill {...drillProps} />;
        case 'Note Professor':
            return <NoteProfessorDrill {...drillProps} />;
        case 'Simon Memory Game':
            return <SimonGameDrill {...drillProps} />;
        case 'Scale Sequencer':
            return <ScaleSequencerDrill {...drillProps} />;
        case 'Degree Dash':
        case 'Degree Dash Pro':
            return <DegreeDashDrill {...drillProps} />;
        case 'Stargate Circle of Fifths':
            return <StargateDrill {...drillProps} />;
        default:
            return <StandardDrill {...drillProps} />;
    }
  }

  return (
    <div className={`bg-stone-900/70 backdrop-blur-lg border border-stone-700/50 p-2 sm:p-4 rounded-xl shadow-2xl w-full h-full flex flex-col overflow-hidden`}>
      {renderDrill()}
      {showStudyModal && (
        <KeyConjurerFailureModal
          onClose={onQuit}
          onTryAgain={handleModalTryAgain}
          language={settings.language}
        />
      )}
    </div>
  );
};

export default Quiz;
