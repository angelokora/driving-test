import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInstructorDrill } from '../src/exercises/instructorDrill';
import { createExerciseMenu } from '../src/ui/exerciseMenu';
import { browserSpeech, createExercisePanel, type SpeechSink } from '../src/ui/exercisePanel';
import type { InstructionBanner, InstructionContent } from '../src/ui/instructionBanner';

class FakeNode {
  className = '';
  classList = {
    toggle: (name: string, force?: boolean): boolean => {
      const parts = this.className.split(/\s+/).filter(Boolean);
      const has = parts.includes(name);
      const on = force ?? !has;
      const next = parts.filter((part) => part !== name);
      if (on) next.push(name);
      this.className = next.join(' ');
      return on;
    },
  };
  textContent: string | null = null;
  title = '';
  hidden = false;
  type = '';
  disabled = false;
  checked = false;
  children: FakeNode[] = [];
  private listeners = new Map<string, () => void>();

  setAttribute(): void {}

  append(...nodes: FakeNode[]): void {
    this.children.push(...nodes);
  }

  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, listener);
  }

  dispatch(type: string): void {
    this.listeners.get(type)?.();
  }
}

function installDocument(): FakeNode[] {
  const created: FakeNode[] = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const node = new FakeNode();
      created.push(node);
      return node;
    },
  });
  return created;
}

function recordingBanner(): InstructionBanner & { content: InstructionContent | null } {
  return {
    content: null,
    set(content) {
      this.content = content;
    },
    destroy() {},
  };
}

function find(nodes: FakeNode[], text: string): FakeNode {
  const node = nodes.find((candidate) => candidate.textContent === text);
  if (!node) throw new Error(`introuvable : ${text}`);
  return node;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('panneau des consignes', () => {
  it('désactive la voix absente et laisse l’exercice en texte', () => {
    const created = installDocument();
    const spoken: string[] = [];
    const speech: SpeechSink = {
      available: false,
      speak(text) {
        spoken.push(text);
      },
      cancel() {},
    };
    const ghosts: Array<number | null> = [];
    const banner = recordingBanner();
    const panel = createExercisePanel(
      new FakeNode() as unknown as HTMLElement,
      banner,
      speech,
      (turns) => ghosts.push(turns),
      () => {},
    );
    const panelElement = created.find((node) => node.className === 'exercise-panel');
    expect(panelElement?.hidden).toBe(true);
    const checkbox = created.find((node) => node.type === 'checkbox');
    expect(checkbox?.disabled).toBe(true);
    expect(checkbox?.checked).toBe(false);

    panel.open(createInstructorDrill(() => 0));
    expect(panelElement?.hidden).toBe(false);
    find(created, 'Commencer').dispatch('click');
    expect(banner.content?.text).toBe('un quart de tour à droite');
    expect(banner.content?.progress).toBe('Consigne 1 / 10');
    expect(banner.content?.prominent).toBe(true);
    expect(spoken).toEqual([]);

    find(created, 'Montrer').dispatch('click');
    expect(ghosts.at(-1)).toBe(0.25);
  });

  it('lit la consigne en français et se tait si l’option est coupée', () => {
    const spoken: { text: string; lang: string; voice: string | null }[] = [];
    const cancelled = { count: 0 };
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        voice: { name: string } | null = null;
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal('speechSynthesis', {
      cancel() {
        cancelled.count += 1;
      },
      getVoices: () => [{ lang: 'fr-FR', name: 'Audrey' }],
      speak(utterance: { text: string; lang: string; voice: { name: string } | null }) {
        spoken.push({ text: utterance.text, lang: utterance.lang, voice: utterance.voice?.name ?? null });
      },
    });
    const speech = browserSpeech();
    expect(speech.available).toBe(true);
    speech.speak('un quart de tour à gauche');
    expect(spoken).toEqual([{ text: 'un quart de tour à gauche', lang: 'fr-FR', voice: 'Audrey' }]);

    const created = installDocument();
    const panel = createExercisePanel(
      new FakeNode() as unknown as HTMLElement,
      recordingBanner(),
      speech,
      () => {},
      () => {},
    );
    panel.open(createInstructorDrill(() => 0));
    find(created, 'Commencer').dispatch('click');
    expect(spoken.map((item) => item.text)).toContain('un quart de tour à droite');

    const checkbox = created.find((node) => node.type === 'checkbox');
    if (!checkbox) throw new Error('case voix manquante');
    const before = cancelled.count;
    checkbox.checked = false;
    checkbox.dispatch('change');
    expect(cancelled.count).toBe(before + 1);
  });

  it('propose Conduite libre par défaut', () => {
    const created = installDocument();
    const choices: string[] = [];
    createExerciseMenu(new FakeNode() as unknown as HTMLElement, (choice) => choices.push(choice));
    const free = find(created, 'Conduite libre');
    const drill = find(created, 'Consignes');
    expect(free.className).toContain('is-active');
    expect(drill.className).not.toContain('is-active');
    drill.dispatch('click');
    expect(choices).toEqual(['instructor']);
    expect(drill.className).toContain('is-active');
    expect(free.className).not.toContain('is-active');
  });

  it('affiche des libellés courts pour les exercices longs', () => {
    const created = installDocument();
    createExerciseMenu(new FakeNode() as unknown as HTMLElement, () => undefined);
    expect(find(created, 'Tout droit').title).toBe('Trouver le vrai tout droit');
    expect(find(created, 'Créneau').textContent).toBe('Créneau');
    expect(find(created, 'Consignes').title).toBe('Consignes du moniteur');
    expect(created.some((node) => node.textContent === 'Trouver le vrai tout droit')).toBe(false);
  });
});
