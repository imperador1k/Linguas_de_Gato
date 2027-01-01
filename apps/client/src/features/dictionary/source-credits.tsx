import type { DictionaryManifest } from '@ldg/shared';

const LINK = 'underline underline-offset-4 hover:text-foreground';

/**
 * Who the dictionary's content comes from and under which licence, as the loaded manifest says it, so the text is
 * always that of the version shown. The licence file beside the data holds the same credits and the changes made.
 */
export function SourceCredits({ manifest, licenceUrl }: { manifest: DictionaryManifest; licenceUrl: string }) {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      {manifest.sources
        .filter((source) => source.layer === 'lexicon' || source.distribution === 'public')
        .map((source) => (
          <div key={source.id} className="flex flex-col gap-1">
            <p className="break-words">{source.attribution}</p>
            <p>
              Source:{' '}
              <a href={source.url} target="_blank" rel="noreferrer" className={LINK}>
                {source.name}
              </a>
              . Licence:{' '}
              {source.licence.url ? (
                <a href={source.licence.url} target="_blank" rel="noreferrer" className={LINK}>
                  {source.licence.name}
                </a>
              ) : (
                source.licence.name
              )}
              .
            </p>
          </div>
        ))}
      <p>
        <a href={licenceUrl} target="_blank" rel="noreferrer" className={LINK}>
          Full licence notice and list of changes (LICENSE.txt)
        </a>
      </p>
    </div>
  );
}
