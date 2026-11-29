import { type Extension, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView } from '@codemirror/view';

export interface SpellMarkRange {
  from: number;
  to: number;
}

export const setSpellMarksEffect = StateEffect.define<SpellMarkRange[]>();

const misspelledMark = Decoration.mark({
  class: 'cm-spell-misspelled',
});

const spellMarksField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    let next = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setSpellMarksEffect)) {
        const docLen = tr.state.doc.length;
        const valid = effect.value
          .filter((r) => r.from >= 0 && r.to > r.from && r.to <= docLen)
          .sort((a, b) => a.from - b.from || a.to - b.to);
        next = Decoration.set(valid.map((r) => misspelledMark.range(r.from, r.to)));
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function spellcheckExtension(): Extension {
  return [spellMarksField];
}
