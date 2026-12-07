import katex from 'katex';
import { useMemo } from 'react';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function MathFormula({ latex, displayMode = true, className = '' }: MathFormulaProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
        output: 'htmlAndMathml',
      });
    } catch {
      return null;
    }
  }, [latex, displayMode]);

  if (!html) {
    return (
      <code className={`font-mono text-sm text-slate-800 dark:text-slate-200 ${className}`}>
        {latex}
      </code>
    );
  }

  return (
    <span
      className={`katex-wrapper overflow-x-auto max-w-full inline-block align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
