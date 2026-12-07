import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { basicSetup, EditorView } from 'codemirror';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../stores/appStore';

interface CodeEditorPaneProps {
  value: string;
  language: 'javascript' | 'python' | 'html' | 'css' | 'c' | 'java';
  onChange: (next: string) => void;
  minHeight?: string;
}

export function CodeEditorPane({
  value,
  language,
  onChange,
  minHeight = '220px',
}: CodeEditorPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const theme = useAppStore((s) => s.theme);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current) return;

    const langExt =
      language === 'python'
        ? python()
        : language === 'html'
        ? html()
        : language === 'css'
        ? css()
        : javascript();

    const extensions = [
      basicSetup,
      langExt,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current(update.state.doc.toString());
        }
      }),
      EditorView.theme({
        '&': { minHeight, fontSize: '13px', fontFamily: 'var(--font-mono)' },
        '.cm-scroller': { overflow: 'auto' },
      }),
    ];

    if (theme === 'dark') {
      extensions.push(oneDark);
    }

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [language, theme, minHeight]);

  // Sync external reset without recreating editor
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div
      ref={containerRef}
      className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
    />
  );
}
