import { BookOpen } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PracticeStart } from './practice-start';

it('presents the steps in order with a single start button and an optional alternative', () => {
  const html = renderToStaticMarkup(
    <PracticeStart
      icon={BookOpen}
      title="First text"
      steps={['Choose a text', 'Read it', 'Check comprehension']}
      action="New text"
      onStart={() => {}}
      secondary={<a href="/library">Library</a>}
    />,
  );
  expect(html.match(/<button\b/g)).toHaveLength(1);
  expect(html.match(/<li\b/g)).toHaveLength(3);
  expect(html).toMatch(/<ol.*Choose a text.*Read it.*Check comprehension.*<\/ol>.*New text.*Library/);
});
