import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { cn } from '../../lib/utils';
import {
  Clock, ChevronLeft, ChevronRight, CheckCircle, XCircle,
  Zap, AlertTriangle
} from 'lucide-react';

export default function AssessmentQuiz({ assessment, attempt, onSubmit, onComplete }) {
  const questions = useMemo(() => assessment?.questions || [], [assessment?.questions]);
  const totalQuestions = questions.length;
  const timeLimitSeconds = (assessment?.time_limit_minutes || 30) * 60;

  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(timeLimitSeconds);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);
  const hasAutoSubmitted = useRef(false);
  const answersRef = useRef(answers);
  const timeLeftRef = useRef(timeLeft);

  // Keep refs in sync
  useEffect(() => {
    answersRef.current = answers;
    timeLeftRef.current = timeLeft;
  });

  const doSubmit = useCallback(async (currentAnswers, currentTimeLeft) => {
    if (hasAutoSubmitted.current) return;
    hasAutoSubmitted.current = true;
    setSubmitting(true);
    setShowConfirm(false);
    clearInterval(timerRef.current);
    try {
      const answersArray = questions.map((_, i) => currentAnswers[i] ?? null);
      const res = await onSubmit(attempt.id || attempt.attempt_id, {
        answers: answersArray,
        time_taken_seconds: timeLimitSeconds - currentTimeLeft,
      });
      setResult(res.data || res);
      if (onComplete) onComplete(res.data || res);
    } catch {
      setResult({
        score: 0,
        passed: false,
        total_questions: totalQuestions,
        correct_answers: 0,
        message: 'Submission failed. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  }, [attempt, onComplete, onSubmit, questions, timeLimitSeconds, totalQuestions]);

  const handleSubmit = useCallback(() => {
    doSubmit(answersRef.current, timeLeftRef.current);
  }, [doSubmit]);

  // Timer countdown
  useEffect(() => {
    if (result) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [result]);

  // Auto-submit when time runs out
  useEffect(() => {
    if (timeLeft === 0 && !result && !hasAutoSubmitted.current) {
      doSubmit(answersRef.current, 0);
    }
  }, [timeLeft, result, doSubmit]);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const selectAnswer = useCallback((questionIndex, optionIndex) => {
    setAnswers(prev => ({ ...prev, [questionIndex]: optionIndex }));
  }, []);

  const answeredCount = Object.keys(answers).length;
  const progressPct = totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0;
  const isTimeLow = timeLeft < 60;
  const isTimeCritical = timeLeft < 30;

  // ─── Results View ───
  if (result) {
    const score = result.score ?? 0;
    const passed = result.passed;
    const correct = result.correct_answers ?? 0;
    const total = result.total_questions ?? totalQuestions;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="text-center py-6">
          <div className={cn(
            'inline-flex items-center justify-center w-20 h-20 rounded-full mb-4',
            passed ? 'bg-emerald-100' : 'bg-red-100'
          )}>
            {passed
              ? <CheckCircle className="w-10 h-10 text-emerald-600" />
              : <XCircle className="w-10 h-10 text-red-600" />
            }
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-1">
            {passed ? 'Congratulations!' : 'Assessment Not Passed'}
          </h2>
          <p className="text-gray-500">
            {passed ? 'You have successfully passed this assessment.' : 'Keep practicing and try again!'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="grid grid-cols-3 gap-4 text-center mb-6">
            <div>
              <p className={cn('text-2xl font-bold', pct >= 70 ? 'text-emerald-600' : pct >= 50 ? 'text-yellow-600' : 'text-red-600')}>
                {score}%
              </p>
              <p className="text-xs text-gray-500">Score</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">{correct}/{total}</p>
              <p className="text-xs text-gray-500">Correct</p>
            </div>
            <div>
              <p className={cn('text-2xl font-bold', passed ? 'text-emerald-600' : 'text-red-600')}>
                {passed ? 'Pass' : 'Fail'}
              </p>
              <p className="text-xs text-gray-500">Result</p>
            </div>
          </div>

          {/* Score bar */}
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-700',
                pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'
              )}
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Question Breakdown */}
          {result.breakdown && result.breakdown.length > 0 && (
            <div className="mt-6 space-y-3">
              <h4 className="text-sm font-semibold text-gray-700">Question Breakdown</h4>
              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {result.breakdown.map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    {item.correct
                      ? <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                      : <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                    }
                    <span className="text-sm text-gray-700 flex-1 truncate">
                      {item.question_text || `Question ${i + 1}`}
                    </span>
                    <span className={cn('text-xs font-medium', item.correct ? 'text-emerald-600' : 'text-red-600')}>
                      {item.correct ? 'Correct' : 'Incorrect'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── No questions fallback ───
  const question = questions[currentQ];
  if (!question) {
    return (
      <div className="text-center py-12 text-gray-500">
        <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-yellow-400" />
        <p>No questions available for this assessment.</p>
      </div>
    );
  }

  // ─── Quiz View ───
  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex items-center justify-between bg-white rounded-xl border border-gray-100 p-3">
        <div className="flex items-center gap-3">
          <Zap className="w-5 h-5 text-sky-600" />
          <span className="text-sm font-semibold text-gray-900 truncate max-w-[200px]">{assessment.name}</span>
        </div>
        <div className={cn(
          'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-mono font-bold',
          isTimeCritical ? 'bg-red-50 text-red-700 animate-pulse' :
          isTimeLow ? 'bg-yellow-50 text-yellow-700' : 'bg-gray-50 text-gray-700'
        )}>
          <Clock className="w-4 h-4" />
          {formatTime(timeLeft)}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-xl border border-gray-100 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-gray-500">
            Question {currentQ + 1} of {totalQuestions}
          </span>
          <span className="text-xs font-medium text-gray-500">
            {answeredCount} answered
          </span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="flex gap-4">
        {/* Question Navigation Dots (Desktop) */}
        <div className="hidden md:flex flex-col gap-1.5 pt-1">
          {questions.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrentQ(i)}
              className={cn(
                'w-8 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center',
                i === currentQ
                  ? 'bg-sky-600 text-white shadow-sm'
                  : answers[i] !== undefined
                    ? 'bg-sky-100 text-sky-700'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>

        {/* Question Content */}
        <div className="flex-1 bg-white rounded-xl border border-gray-100 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">
            {question.question_text || question.text}
          </h3>

          <div className="space-y-3">
            {(question.options || []).map((option, oi) => (
              <label
                key={oi}
                className={cn(
                  'flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all',
                  answers[currentQ] === oi
                    ? 'border-sky-500 bg-sky-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                )}
              >
                <input
                  type="radio"
                  name={`question-${currentQ}`}
                  checked={answers[currentQ] === oi}
                  onChange={() => selectAnswer(currentQ, oi)}
                  className="w-4 h-4 text-sky-600 border-gray-300 focus:ring-sky-500"
                />
                <span className={cn(
                  'flex-shrink-0 w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold',
                  answers[currentQ] === oi
                    ? 'border-sky-500 bg-sky-500 text-white'
                    : 'border-gray-300 text-gray-500'
                )}>
                  {String.fromCharCode(65 + oi)}
                </span>
                <span className="text-sm text-gray-800">{option.text || option}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => setCurrentQ(prev => Math.max(0, prev - 1))}
          disabled={currentQ === 0}
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> Previous
        </Button>

        {/* Mobile dots */}
        <div className="flex md:hidden gap-1 items-center">
          {questions.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrentQ(i)}
              className={cn(
                'w-2 h-2 rounded-full transition-all',
                i === currentQ ? 'bg-sky-600 w-4' :
                answers[i] !== undefined ? 'bg-sky-300' : 'bg-gray-300'
              )}
            />
          ))}
        </div>

        {currentQ < totalQuestions - 1 ? (
          <Button onClick={() => setCurrentQ(prev => Math.min(totalQuestions - 1, prev + 1))}>
            Next <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        ) : (
          <Button
            onClick={() => setShowConfirm(true)}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            <CheckCircle className="w-4 h-4 mr-1" /> Submit
          </Button>
        )}
      </div>

      {/* Submit Confirmation Modal */}
      <Modal isOpen={showConfirm} onClose={() => setShowConfirm(false)} title="Submit Assessment?" size="sm">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-yellow-100 p-2 flex-shrink-0">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </div>
            <div className="text-sm text-gray-600">
              <p>You have answered <strong>{answeredCount}</strong> out of <strong>{totalQuestions}</strong> questions.</p>
              {answeredCount < totalQuestions && (
                <p className="mt-1 text-yellow-700">
                  {totalQuestions - answeredCount} question(s) are unanswered. Unanswered questions will be marked as incorrect.
                </p>
              )}
              <p className="mt-2">This action cannot be undone.</p>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowConfirm(false)}>Go Back</Button>
            <Button onClick={handleSubmit} loading={submitting}>
              Submit Now
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
