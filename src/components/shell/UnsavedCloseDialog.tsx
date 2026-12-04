import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { clioBridge } from '../../bridge/clioBridge';
import { t } from '../../i18n';
import { useAppStore } from '../../store/appStore';
import { useEditorStore } from '../../store/editorStore';

export function UnsavedCloseDialog() {
  const locale = useAppStore((s) => s.locale);
  void locale;
  const open = useEditorStore((s) => s.closeConfirmOpen);
  const setOpen = useEditorStore((s) => s.setCloseConfirmOpen);
  const flushActiveSheet = useEditorStore((s) => s.flushActiveSheet);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSaveAndClose = async () => {
    setSaving(true);
    const ok = await flushActiveSheet();
    setSaving(false);
    if (ok) {
      setOpen(false);
      await clioBridge.destroyWindow();
    }
  };

  const handleDiscardAndClose = async () => {
    setOpen(false);
    await clioBridge.destroyWindow();
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]" />
        <Dialog.Content
          data-testid="unsaved-close-dialog"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-[8px] border p-5 shadow-xl outline-none space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <Dialog.Title className="text-[14px] font-semibold text-[var(--ink-primary)]">
                {t('Unsaved changes')}
              </Dialog.Title>
              <Dialog.Description className="text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                {t('You have unsaved edits in the current sheet. Do you want to save before closing?')}
              </Dialog.Description>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              data-testid="unsaved-cancel-close-btn"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 rounded-[6px] text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              data-testid="unsaved-discard-and-close-btn"
              onClick={() => void handleDiscardAndClose()}
              className="px-3 py-1.5 rounded-[6px] text-[12px] text-red-500 hover:bg-[var(--bg-hover)] transition-colors"
            >
              {t('Discard')}
            </button>
            <button
              type="button"
              disabled={saving}
              data-testid="unsaved-save-and-close-btn"
              onClick={() => void handleSaveAndClose()}
              style={{ backgroundColor: 'var(--clio-accent)' }}
              className="px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium text-white hover:brightness-95 transition-all disabled:opacity-60"
            >
              {saving ? t('Saving…') : t('Save & Close')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
