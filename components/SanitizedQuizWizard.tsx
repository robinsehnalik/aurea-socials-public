'use client';

/**
 * Sanitized Service Diagnostic Quiz Pattern
 *
 * Extracted from aurea-socials.com (Aurea Socials)
 * Demonstrates a zero-dependency React multi-step state machine with
 * deterministic multi-category scoring, tie-breaking fallback, and
 * deep-linked recommendation routing (?service=<id>).
 *
 * All answers remain in local client state (no backend tracking or database).
 */

import React, { useState } from 'react';

export type OutcomeKey =
  | 'strategy'
  | 'management'
  | 'content'
  | 'creator_consult'
  | 'web'
  | 'universal';

export interface QuizQuestion {
  id: string;
  question: string;
  options: Array<{ label: string; value: string }>;
}

export interface QuizOutcome {
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
}

const SCORE_MAP: Record<string, OutcomeKey[]> = {
  A1: ['strategy', 'management'],
  B1: ['strategy', 'management'],
  C1: ['content'],
  D1: ['web'],
  A2: ['management'],
  B2: ['content'],
  C2: ['web'],
  D2: ['strategy', 'management'],
  E2: ['creator_consult'],
  A3: ['content', 'creator_consult'],
  B3: ['strategy', 'management', 'content', 'creator_consult', 'web'],
  C3: ['strategy', 'management', 'content', 'creator_consult', 'web'],
  A4: ['strategy', 'management', 'content', 'creator_consult', 'web'],
  B4: ['strategy', 'management', 'content', 'creator_consult', 'web'],
  C4: ['management', 'content', 'web'],
  D4: ['management'],
  A5: ['management', 'web'],
  B5: ['web', 'content', 'creator_consult'],
  C5: ['creator_consult'],
  D5: ['management', 'content', 'web'],
  E5: ['strategy'],
};

/**
 * Pure deterministic scoring function.
 * Returns the single highest-scoring category, or falls back to 'universal'
 * when multiple categories tie or no weighted answers match.
 */
export function calculateQuizOutcome(answers: Record<string, string>): OutcomeKey {
  const counts: Record<OutcomeKey, number> = {
    strategy: 0,
    management: 0,
    content: 0,
    creator_consult: 0,
    web: 0,
    universal: 0,
  };

  for (const answerCode of Object.values(answers)) {
    const matchedCategories = SCORE_MAP[answerCode] ?? [];
    for (const category of matchedCategories) {
      counts[category] += 1;
    }
  }

  const ranked = (Object.entries(counts) as Array<[OutcomeKey, number]>).sort(
    (a, b) => b[1] - a[1]
  );

  if (ranked[0] && ranked[0][1] > 0) {
    const topScore = ranked[0][1];
    const tiedTop = ranked.filter(([, score]) => score === topScore);
    if (tiedTop.length === 1) {
      return tiedTop[0][0];
    }
  }

  return 'universal';
}

interface SanitizedQuizWizardProps {
  questions: QuizQuestion[];
  outcomes: Record<OutcomeKey, QuizOutcome>;
}

export default function SanitizedQuizWizard({
  questions,
  outcomes,
}: SanitizedQuizWizardProps) {
  const totalQuestions = questions.length;
  const resultStep = totalQuestions + 1;

  const [stepIndex, setStepIndex] = useState(0); // 0 = intro, 1..N = questions, N+1 = outcome
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [animating, setAnimating] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<OutcomeKey>('universal');

  const transitionTo = (nextStep: number, dir: 'forward' | 'backward') => {
    setDirection(dir);
    setAnimating(true);
    setTimeout(() => {
      setStepIndex(nextStep);
      setAnimating(false);
    }, 250);
  };

  const handleSelectOption = (questionId: string, value: string) => {
    const updatedAnswers = { ...answers, [questionId]: value };
    setAnswers(updatedAnswers);

    if (stepIndex < totalQuestions) {
      transitionTo(stepIndex + 1, 'forward');
    } else {
      setOutcome(calculateQuizOutcome(updatedAnswers));
      transitionTo(resultStep, 'forward');
    }
  };

  const currentQuestion = questions[stepIndex - 1];
  const activeOutcome = outcomes[outcome] ?? outcomes.universal;
  const progressPct =
    stepIndex === 0 ? 0 : stepIndex >= resultStep ? 100 : (stepIndex / totalQuestions) * 100;

  return (
    <section aria-label="Service Diagnostic Quiz">
      {stepIndex === 0 && (
        <div>
          <h2>Find the right service for your brand</h2>
          <button type="button" onClick={() => setStepIndex(1)}>
            Start Quiz
          </button>
        </div>
      )}

      {stepIndex >= 1 && stepIndex <= totalQuestions && currentQuestion && (
        <div
          style={{
            transition: 'opacity 0.25s ease, transform 0.25s ease',
            opacity: animating ? 0 : 1,
            transform: animating
              ? direction === 'forward'
                ? 'translateY(-15px)'
                : 'translateY(15px)'
              : 'translateY(0)',
          }}
        >
          <p>
            Step {stepIndex} of {totalQuestions}
          </p>
          <h2>{currentQuestion.question}</h2>

          <div role="group" aria-label={currentQuestion.question}>
            {currentQuestion.options.map((option) => {
              const isSelected = answers[currentQuestion.id] === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectOption(currentQuestion.id, option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div>
            <button
              type="button"
              disabled={stepIndex <= 1}
              onClick={() => transitionTo(stepIndex - 1, 'backward')}
            >
              Previous
            </button>
          </div>
        </div>
      )}

      {stepIndex === resultStep && (
        <div>
          <h2>{activeOutcome.title}</h2>
          <p>{activeOutcome.description}</p>
          <a href={activeOutcome.href}>{activeOutcome.ctaLabel}</a>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setStepIndex(0);
            }}
          >
            Restart
          </button>
        </div>
      )}

      <div
        role="progressbar"
        aria-valuenow={Math.round(progressPct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: `${progressPct}%` }} />
      </div>
    </section>
  );
}
