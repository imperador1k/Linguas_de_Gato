import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { NotFoundPage, RouteErrorPage } from '@/features/planned/not-found-page';
import { PlannedModulePage } from '@/features/planned/planned-module-page';
import { MODULES } from './modules';

function AppLoading() {
  return (
    <p role="status" className="grid min-h-dvh place-items-center text-sm text-muted-foreground">
      Loading…
    </p>
  );
}

const plannedRoutes: RouteObject[] = MODULES.filter((learningModule) => learningModule.status === 'planned').map(
  (learningModule) => ({
    path: learningModule.path.slice(1),
    element: <PlannedModulePage moduleId={learningModule.id} />,
  }),
);

export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppShell,
    ErrorBoundary: RouteErrorPage,
    // Shown while a lazy route (e.g. /listening) loads on a direct visit.
    HydrateFallback: AppLoading,
    children: [
      { index: true, Component: DashboardPage },
      {
        path: 'placement',
        lazy: async () => ({ Component: (await import('@/features/placement/placement-page')).PlacementPage }),
      },
      {
        path: 'practice',
        lazy: async () => ({ Component: (await import('@/features/guided/guided-page')).GuidedPage }),
      },
      {
        path: 'listening',
        lazy: async () => {
          const { ListeningPage } = await import('@/features/listening/listening-page');
          return { Component: ListeningPage };
        },
      },
      {
        path: 'listening/watch',
        lazy: async () => {
          const { WatchPage } = await import('@/features/listening/watch-page');
          return { Component: WatchPage };
        },
      },
      {
        path: 'listening/session/:sessionId',
        lazy: async () => {
          const { ListeningSessionPage } = await import('@/features/listening/listening-session-page');
          return { Component: ListeningSessionPage };
        },
      },
      {
        path: 'speaking',
        lazy: async () => {
          const { SpeakingLabPage } = await import('@/features/speaking/speaking-lab-page');
          return { Component: SpeakingLabPage };
        },
      },
      {
        path: 'speaking/conversation',
        lazy: async () => {
          const { VoiceChatPage } = await import('@/features/speaking/voice-chat-page');
          return { Component: VoiceChatPage };
        },
      },
      {
        path: 'speaking/practice/:source/:topicId',
        lazy: async () => {
          const { SpeakingPracticePage } = await import('@/features/speaking/speaking-practice-page');
          return { Component: SpeakingPracticePage };
        },
      },
      {
        path: 'speaking/attempts/:attemptId',
        lazy: async () => {
          const { SpeakingAttemptPage } = await import('@/features/speaking/speaking-attempt-page');
          return { Component: SpeakingAttemptPage };
        },
      },
      {
        path: 'writing',
        lazy: async () => {
          const { WritingLabPage } = await import('@/features/writing/writing-lab-page');
          return { Component: WritingLabPage };
        },
      },
      {
        path: 'writing/tasks/:taskId',
        lazy: async () => {
          const { WritingEditorPage } = await import('@/features/writing/writing-editor-page');
          return { Component: WritingEditorPage };
        },
      },
      {
        path: 'writing/attempts/:attemptId',
        lazy: async () => {
          const { WritingAttemptPage } = await import('@/features/writing/writing-attempt-page');
          return { Component: WritingAttemptPage };
        },
      },
      {
        path: 'grammar',
        lazy: async () => {
          const { GrammarLabPage } = await import('@/features/grammar/grammar-lab-page');
          return { Component: GrammarLabPage };
        },
      },
      {
        path: 'grammar/sets/:setId',
        lazy: async () => {
          const { GrammarSetPage } = await import('@/features/grammar/grammar-set-page');
          return { Component: GrammarSetPage };
        },
      },
      {
        path: 'reading',
        lazy: async () => {
          const { ReadingLabPage } = await import('@/features/reading/reading-lab-page');
          return { Component: ReadingLabPage };
        },
      },
      {
        path: 'reading/texts/:textId',
        lazy: async () => {
          const { ReaderPage } = await import('@/features/reading/reader-page');
          return { Component: ReaderPage };
        },
      },
      {
        path: 'vocabulary',
        lazy: async () => {
          const { VocabularyPage } = await import('@/features/vocabulary/vocabulary-page');
          return { Component: VocabularyPage };
        },
      },
      {
        path: 'vocabulary/entries/:entryId',
        lazy: async () => {
          const { VocabularyEntryPage } = await import('@/features/vocabulary/entry-page');
          return { Component: VocabularyEntryPage };
        },
      },
      {
        path: 'vocabulary/review',
        lazy: async () => {
          const { VocabularyReviewPage } = await import('@/features/vocabulary/review-page');
          return { Component: VocabularyReviewPage };
        },
      },
      {
        path: 'vocabulary/practice/:setId',
        lazy: async () => {
          const { VocabularyPracticePage } = await import('@/features/vocabulary/practice-page');
          return { Component: VocabularyPracticePage };
        },
      },
      {
        // Local Vocabulary Trainer rounds (no AI).
        path: 'vocabulary/train/:setId',
        lazy: async () => {
          const { TrainerPage } = await import('@/features/vocabulary/trainer/trainer-page');
          return { Component: TrainerPage };
        },
      },
      {
        path: 'dictionary',
        lazy: async () => {
          const { DictionaryPage } = await import('@/features/dictionary/dictionary-page');
          return { Component: DictionaryPage };
        },
      },
      {
        // `/progress?section=…` URLs from before M7.1 are redirected inside the page.
        path: 'progress/:section?',
        lazy: async () => {
          const { ProgressPage } = await import('@/features/progress/progress-page');
          return { Component: ProgressPage };
        },
      },
      {
        path: 'settings/:section?',
        lazy: async () => {
          const { SettingsPage } = await import('@/features/settings/settings-page');
          return { Component: SettingsPage };
        },
      },
      ...plannedRoutes,
      { path: '*', Component: NotFoundPage },
    ],
  },
]);
