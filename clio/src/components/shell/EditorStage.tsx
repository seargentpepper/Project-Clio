import { memo } from 'react';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';

export const EditorStage = memo(function EditorStage() {
  const locale = useAppStore((s) => s.locale);
  void locale;

  return (
    <main
      data-testid="editor-stage"
      style={{
        backgroundColor: 'var(--bg-stage)',
        fontFamily: 'var(--font-prose)',
      }}
      className="flex-1 min-w-0 h-full overflow-y-auto flex justify-center px-6 xl:px-12 py-12"
    >
      <div className="w-full max-w-[680px] space-y-6">
        <div className="flex items-baseline gap-2">
          <span
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--clio-accent)' }}
            className="text-[16px] font-medium select-none"
          >
            #
          </span>
          <h1 className="text-[26px] font-bold tracking-tight text-[var(--ink-primary)]">
            {t('Untitled Sheet')}
          </h1>
        </div>
        <p className="text-[17px] leading-[1.75] text-[var(--ink-secondary)]">
          {t('Stage 0 Workbench Ready')}
        </p>
      </div>
    </main>
  );
});
