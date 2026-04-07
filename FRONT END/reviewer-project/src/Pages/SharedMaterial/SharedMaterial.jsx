import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Edit3, Eye, Loader2, Lock, Play, RotateCcw, Trophy, X } from 'lucide-react';

function shuffleArray(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }

  return copy;
}

function Card({ children, className = '', bgColor = 'bg-white' }) {
  return (
    <div className={`border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] ${bgColor} ${className}`}>
      {children}
    </div>
  );
}

function Button({ children, onClick, className = '', bgColor = 'bg-yellow-400', disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex justify-center items-center border-4 border-black rounded-xl font-bold px-5 py-3 transition-all duration-150 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-[2px] active:translate-y-[1px] active:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ${bgColor} ${className}`}
    >
      {children}
    </button>
  );
}

function renderReviewerInlineText(text) {
  const chunks = String(text ?? '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);

  return chunks.map((chunk, index) => {
    if (/^\*\*[^*]+\*\*$/.test(chunk)) {
      return <strong key={`shared-reviewer-strong-${index}`}>{chunk.slice(2, -2)}</strong>;
    }

    if (/^\*[^*]+\*$/.test(chunk)) {
      return <em key={`shared-reviewer-em-${index}`}>{chunk.slice(1, -1)}</em>;
    }

    return <React.Fragment key={`shared-reviewer-text-${index}`}>{chunk}</React.Fragment>;
  });
}

export default function SharedMaterial() {
  const { shareToken } = useParams();
  const navigate = useNavigate();

  const [material, setMaterial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const [flashcards, setFlashcards] = useState([]);
  const [showAnswer, setShowAnswer] = useState(false);
  const [currentFlashcardIndex, setCurrentFlashcardIndex] = useState(0);
  const [knownFlashcards, setKnownFlashcards] = useState({});
  const [flashcardsFinished, setFlashcardsFinished] = useState(false);

  const [quizDeck, setQuizDeck] = useState([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [currentSelection, setCurrentSelection] = useState(null);
  const [quizResults, setQuizResults] = useState([]);

  useEffect(() => {
    async function loadSharedMaterial() {
      setLoading(true);
      setError('');

      try {
        const token = localStorage.getItem('auth_token');
        const headers = { Accept: 'application/json' };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(`/api/materials/shared/${shareToken}`, { headers });
        const data = await response.json().catch(() => null);

        if (!response.ok) {
          if (response.status === 404) setIsPrivate(true);
          throw new Error(data?.message || data?.error || 'Unable to open shared material.');
        }

        setMaterial(data);
      } catch (requestError) {
        setError(requestError.message || 'Unable to open shared material.');
      } finally {
        setLoading(false);
      }
    }

    loadSharedMaterial();
  }, [shareToken]);

  useEffect(() => {
    if (!material) return;

    setShowAnswer(false);
    setCurrentFlashcardIndex(0);
    setKnownFlashcards({});
    setFlashcardsFinished(false);

    setQuizStarted(false);
    setQuizFinished(false);
    setCurrentQuizIndex(0);
    setCurrentSelection(null);
    setQuizResults([]);

    if (material.type === 'flashcards') {
      setFlashcards(shuffleArray(material.flashcards || []));
    } else {
      setFlashcards([]);
    }

    if (material.type === 'quiz') {
      const shuffledQuestions = shuffleArray(material.quiz_questions || []).map((question) => {
        const optionObjects = (question.options || []).map((option, index) => ({
          label: option,
          originalIndex: index,
        }));

        const shuffledOptions = shuffleArray(optionObjects);
        const shuffledCorrectIndex = shuffledOptions.findIndex((option) => option.originalIndex === question.correct_index);

        return {
          ...question,
          options: shuffledOptions.map((option) => option.label),
          shuffled_correct_index: shuffledCorrectIndex,
        };
      });

      setQuizDeck(shuffledQuestions);
    } else {
      setQuizDeck([]);
    }
  }, [material]);

  const reviewerSections = useMemo(() => {
    if (!material?.reviewer_content) return [];
    return material.reviewer_content
      .split(/\n{2,}/)
      .map((section) => section.trim())
      .filter(Boolean);
  }, [material]);

  const currentFlashcard = flashcards[currentFlashcardIndex];
  const knownCount = Object.values(knownFlashcards).filter(Boolean).length;
  const flashcardScore = flashcards.length ? Math.round((knownCount / flashcards.length) * 100) : 0;

  const currentQuizQuestion = quizDeck[currentQuizIndex];
  const correctCount = quizResults.filter((result) => result.isCorrect).length;
  const quizScore = quizDeck.length ? Math.round((correctCount / quizDeck.length) * 100) : 0;

  const markFlashcard = (knowsIt) => {
    const card = flashcards[currentFlashcardIndex];
    const key = String(card?.id || `card-${currentFlashcardIndex}`);

    setKnownFlashcards((current) => ({
      ...current,
      [key]: knowsIt,
    }));

    setShowAnswer(false);
    setCurrentFlashcardIndex((index) => {
      const nextIndex = index + 1;
      const isLast = index >= Math.max(flashcards.length - 1, 0);

      if (isLast) {
        setFlashcardsFinished(true);
        return index;
      }

      return nextIndex;
    });
  };

  const submitQuizAnswer = () => {
    if (currentSelection == null || !currentQuizQuestion) return;

    const isCorrect = currentSelection === currentQuizQuestion.shuffled_correct_index;
    const answered = {
      question: currentQuizQuestion.question,
      selectedIndex: currentSelection,
      correctIndex: currentQuizQuestion.shuffled_correct_index,
      options: currentQuizQuestion.options,
      isCorrect,
    };

    setQuizResults((current) => [...current, answered]);

    const isLastQuestion = currentQuizIndex >= quizDeck.length - 1;
    if (isLastQuestion) {
      setQuizFinished(true);
      return;
    }

    setCurrentQuizIndex((index) => index + 1);
    setCurrentSelection(null);
  };

  const resetFlashcards = () => {
    setFlashcards(shuffleArray(material?.flashcards || []));
    setCurrentFlashcardIndex(0);
    setShowAnswer(false);
    setKnownFlashcards({});
    setFlashcardsFinished(false);
  };

  const resetQuiz = () => {
    const reshuffled = shuffleArray((material?.quiz_questions || []).map((question) => {
      const optionObjects = (question.options || []).map((option, index) => ({ label: option, originalIndex: index }));
      const shuffledOptions = shuffleArray(optionObjects);
      const shuffledCorrectIndex = shuffledOptions.findIndex((option) => option.originalIndex === question.correct_index);

      return {
        ...question,
        options: shuffledOptions.map((option) => option.label),
        shuffled_correct_index: shuffledCorrectIndex,
      };
    }));

    setQuizDeck(reshuffled);
    setQuizStarted(false);
    setQuizFinished(false);
    setCurrentQuizIndex(0);
    setCurrentSelection(null);
    setQuizResults([]);
  };

  const ANIM_STYLES = `
    @keyframes cardEnter {
      from { opacity: 0; transform: translateY(14px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0)   scale(1);    }
    }
    @keyframes sectionEnter {
      from { opacity: 0; transform: translateX(-14px); }
      to   { opacity: 1; transform: translateX(0);     }
    }
  `;

  return (
    <>
    <style>{ANIM_STYLES}</style>
    <div className="min-h-screen bg-[#fcfcfc] text-black font-sans px-4 py-8 md:py-12">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <Button onClick={() => navigate('/dashboard')} bgColor="bg-white" className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Back To Dashboard
          </Button>

          {material?.can_edit ? (
            <Button onClick={() => navigate('/dashboard')} bgColor="bg-teal-400" className="gap-2">
              <Edit3 className="w-4 h-4" /> You Can Edit This
            </Button>
          ) : (
            <Card bgColor="bg-yellow-200" className="px-4 py-2">
              <p className="font-black text-sm flex items-center gap-2">
                <Lock className="w-4 h-4" /> View Only
              </p>
            </Card>
          )}
        </div>

        {loading && (
          <Card bgColor="bg-white" className="p-8 text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" />
            <p className="font-bold">Loading shared material...</p>
          </Card>
        )}

        {error && !loading && (
          isPrivate ? (
            <Card bgColor="bg-yellow-200" className="p-8 text-center" style={{ animation: 'cardEnter 320ms ease-out' }}>
              <Lock className="w-14 h-14 mx-auto mb-4" />
              <h2 className="text-3xl font-black mb-2">This Material is Private</h2>
              <p className="font-medium text-gray-700 mb-6">
                The owner has made this material private. The shared link is no longer active.
              </p>
              <Button onClick={() => navigate('/dashboard')} bgColor="bg-black" className="text-white mx-auto gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Dashboard
              </Button>
            </Card>
          ) : (
            <Card bgColor="bg-red-200" className="p-6" style={{ animation: 'cardEnter 320ms ease-out' }}>
              <p className="font-black">{error}</p>
            </Card>
          )
        )}

        {!loading && !error && material && (
          <div className="space-y-6">
            <Card bgColor="bg-pink-300" className="p-6">
              <h1 className="text-3xl md:text-4xl font-black mb-2">{material.title}</h1>
              <p className="font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                <Eye className="w-4 h-4" />
                {material.type} • {material.item_count} items • {material.source === 'ai' ? 'AI made' : 'Manual'}
              </p>
            </Card>

            {material.type === 'flashcards' && (
              <div className="space-y-6">
                {!flashcardsFinished && (
                  <Card key={`fc-${currentFlashcardIndex}-${showAnswer}`} bgColor={showAnswer ? 'bg-pink-300' : 'bg-yellow-300'} className="p-8 min-h-[340px] flex flex-col justify-between" style={{ animation: 'cardEnter 260ms ease-out' }}>
                    <div className="flex justify-between items-center gap-3">
                      <span className="font-black uppercase tracking-wider text-sm bg-white border-2 border-black px-3 py-1 rounded-full">
                        Card {currentFlashcardIndex + 1} / {flashcards.length}
                      </span>
                      <span className="font-black text-lg">{showAnswer ? 'Answer Side' : 'Prompt Side'}</span>
                    </div>

                    <div className="py-8 text-center">
                      <p className="text-sm font-black uppercase tracking-[0.2em] text-gray-700 mb-4">{showAnswer ? 'Back' : 'Front'}</p>
                      <h2 className="text-3xl md:text-4xl font-black leading-tight">{showAnswer ? currentFlashcard?.back : currentFlashcard?.front}</h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Button onClick={() => { setCurrentFlashcardIndex((index) => Math.max(index - 1, 0)); setShowAnswer(false); }} disabled={currentFlashcardIndex === 0} bgColor="bg-white">Previous</Button>
                      <Button onClick={() => setShowAnswer((value) => !value)} bgColor="bg-black" className="text-white">Flip Card</Button>
                      <Button onClick={() => markFlashcard(false)} bgColor="bg-red-300" className="gap-2"><X className="w-4 h-4" /> Need Review</Button>
                    </div>

                    <Button onClick={() => markFlashcard(true)} bgColor="bg-green-300" className="gap-2 mt-3">
                      <Check className="w-4 h-4" /> I Know This
                    </Button>
                  </Card>
                )}

                {flashcardsFinished && (
                  <Card bgColor="bg-yellow-300" className="p-8 text-center" style={{ animation: 'cardEnter 300ms ease-out' }}>
                    <h3 className="text-4xl font-black mb-2">Flashcard Round Complete</h3>
                    <p className="text-xl font-bold mb-2">Confidence score: {knownCount} / {flashcards.length}</p>
                    <p className="font-black text-2xl bg-white inline-block border-4 border-black rounded-xl px-4 py-2">
                      {flashcardScore}%
                    </p>
                    <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                      <Button onClick={resetFlashcards} bgColor="bg-black" className="text-white gap-2">
                        <RotateCcw className="w-4 h-4" /> Retry With New Shuffle
                      </Button>
                    </div>
                  </Card>
                )}
              </div>
            )}

            {material.type === 'quiz' && (
              <div className="space-y-6">
                <Card bgColor="bg-teal-300" className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h2 className="text-2xl font-black">Quiz Mode</h2>
                    <p className="font-medium text-gray-800">You will get one shuffled question at a time and see your final score at the end.</p>
                  </div>
                  <div className="bg-white border-4 border-black rounded-xl px-4 py-3 font-black text-lg">
                    Score: {correctCount} / {quizDeck.length || 0}
                  </div>
                </Card>

                {!quizStarted && !quizFinished && (
                  <Card bgColor="bg-white" className="p-8 text-center">
                    <h3 className="text-3xl font-black mb-2">Ready To Start?</h3>
                    <p className="font-medium text-gray-700 mb-6">Tap start to begin the simulation experience.</p>
                    <Button onClick={() => setQuizStarted(true)} bgColor="bg-black" className="text-white mx-auto gap-2">
                      <Play className="w-4 h-4" /> Start Quiz
                    </Button>
                  </Card>
                )}

                {quizStarted && !quizFinished && currentQuizQuestion && (
                  <Card key={`q-${currentQuizIndex}`} bgColor="bg-white" className="p-6" style={{ animation: 'cardEnter 260ms ease-out' }}>
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-2xl font-black">Question {currentQuizIndex + 1} / {quizDeck.length}</h3>
                      <span className="font-black bg-yellow-300 border-2 border-black rounded-full px-3 py-1">{Math.round(((currentQuizIndex + 1) / quizDeck.length) * 100)}%</span>
                    </div>
                    <p className="text-2xl font-black mb-6">{currentQuizQuestion.question}</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      {currentQuizQuestion.options.map((option, optionIndex) => {
                        const isSelected = currentSelection === optionIndex;

                        return (
                          <button
                            key={`${currentQuizIndex}-${optionIndex}`}
                            onClick={() => setCurrentSelection(optionIndex)}
                            className={`text-left p-4 border-4 border-black rounded-xl font-bold shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all hover:-translate-y-1 ${isSelected ? 'bg-pink-300 -translate-y-1 -translate-x-1 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]' : 'bg-white'}`}
                          >
                            <div className="flex items-start gap-3">
                              <span className="w-8 h-8 rounded-full border-2 border-black bg-white flex items-center justify-center font-black flex-shrink-0">
                                {String.fromCharCode(65 + optionIndex)}
                              </span>
                              <span>{option}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <Button onClick={submitQuizAnswer} disabled={currentSelection == null} bgColor="bg-black" className="text-white gap-2">
                        {currentQuizIndex >= quizDeck.length - 1 ? 'Finish Quiz' : 'Next Question'}
                      </Button>
                    </div>
                  </Card>
                )}

                {quizFinished && (
                  <div className="space-y-6">
                    <Card bgColor="bg-yellow-300" className="p-8 text-center" style={{ animation: 'cardEnter 300ms ease-out' }}>
                      <h3 className="text-4xl font-black mb-2">Quiz Complete</h3>
                      <p className="text-xl font-bold mb-2">You scored {correctCount} out of {quizDeck.length}</p>
                      <p className="font-black text-2xl bg-white inline-flex items-center gap-2 border-4 border-black rounded-xl px-4 py-2">
                        <Trophy className="w-5 h-5" /> {quizScore}%
                      </p>
                    </Card>

                    {quizResults.map((result, index) => (
                      <Card key={`result-${index}`} bgColor={result.isCorrect ? 'bg-green-200' : 'bg-red-200'} className="p-5">
                        <p className="font-black mb-2">{index + 1}. {result.question}</p>
                        <p className="font-medium">Your answer: <span className="font-black">{result.options[result.selectedIndex]}</span></p>
                        {!result.isCorrect && (
                          <p className="font-medium">Correct answer: <span className="font-black">{result.options[result.correctIndex]}</span></p>
                        )}
                      </Card>
                    ))}

                    <div className="flex justify-end">
                      <Button onClick={resetQuiz} bgColor="bg-black" className="text-white gap-2">
                        <RotateCcw className="w-4 h-4" /> Retry With New Shuffle
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {material.type === 'reviewer' && (
              <Card bgColor="bg-white" className="p-6 md:p-8 space-y-4">
                {reviewerSections.length === 0 ? (
                  <p className="font-medium text-gray-700">No reviewer content found.</p>
                ) : (
                  reviewerSections.map((section, index) => (
                    <div key={index} className="border-4 border-black rounded-2xl p-5 bg-[#fcfcfc] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" style={{ animation: `sectionEnter 280ms ease-out ${index * 60}ms both` }}>
                      <p className="font-medium text-lg leading-relaxed whitespace-pre-wrap">{renderReviewerInlineText(section)}</p>
                    </div>
                  ))
                )}
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
    </>
  );
}

