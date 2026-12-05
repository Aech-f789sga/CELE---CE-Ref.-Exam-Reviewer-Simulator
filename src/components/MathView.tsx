import React, { useMemo } from 'react';
import katex from 'katex';

interface MathViewProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
  block?: boolean;
  formula?: boolean;
}

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'inline-math'; value: string }
  | { kind: 'display-math'; value: string };

function splitMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  let textStart = 0;

  const flushText = (end: number) => {
    if (end > textStart) {
      segments.push({ kind: 'text', value: input.slice(textStart, end) });
    }
  };

  /*
   * A backslash escapes the next `$`, so `\$1,000` is a dollar amount and not
   * the start of inline math. The escape is skipped while scanning — the text
   * segment keeps both characters — and unescaped once at render time, below.
   * Without this, an item that quotes two prices ("$6000 ... $500") is read as
   * one math span and KaTeX swallows the words between them.
   */
  while (i < input.length) {
    if (input[i] === '\\' && input[i + 1] === '$') {
      i += 2;
      continue;
    }

    if (input[i] === '$' && input[i + 1] === '$') {
      const close = input.indexOf('$$', i + 2);
      if (close !== -1) {
        flushText(i);
        segments.push({ kind: 'display-math', value: input.slice(i + 2, close) });
        i = close + 2;
        textStart = i;
        continue;
      }
    }

    if (input[i] === '$') {
      let close = i + 1;
      let found = -1;
      while (close < input.length) {
        if (input[close] === '\\' && close + 1 < input.length) {
          close += 2;
          continue;
        }
        if (input[close] === '$') {
          found = close;
          break;
        }
        close++;
      }
      if (found !== -1) {
        flushText(i);
        segments.push({ kind: 'inline-math', value: input.slice(i + 1, found) });
        i = found + 1;
        textStart = i;
        continue;
      }
    }

    i++;
  }

  flushText(input.length);
  return segments;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\n)/g);
  return parts.map((part, idx) => {
    if (part === '\n') {
      return <br key={idx} />;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded border text-[0.9em] font-mono"
          style={{
            backgroundColor: 'var(--app-bg-card-subtle)',
            borderColor: 'var(--app-border)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderKatexHtml(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return tex;
  }
}

export const MathView: React.FC<MathViewProps> = ({
  text,
  className = '',
  style,
  block = false,
  formula = false,
}) => {
  const content = useMemo(() => {
    if (!text) return null;
    if (formula) {
      const cleaned = text.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '');
      return (
        <span dangerouslySetInnerHTML={{ __html: renderKatexHtml(cleaned, block) }} />
      );
    }
    const segments = splitMathSegments(text);
    return segments.map((seg, idx) => {
      if (seg.kind === 'display-math') {
        return (
          <span
            key={idx}
            className="block my-1.5 overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: renderKatexHtml(seg.value, true) }}
          />
        );
      }
      if (seg.kind === 'inline-math') {
        return (
          <span
            key={idx}
            dangerouslySetInnerHTML={{ __html: renderKatexHtml(seg.value, false) }}
          />
        );
      }
      return (
        <React.Fragment key={idx}>
          {renderInlineFormatting(seg.value.replace(/\\\$/g, '$'))}
        </React.Fragment>
      );
    });
  }, [text, block, formula]);

  const Tag = block ? 'div' : 'span';
  return (
    <Tag className={className} style={style}>
      {content}
    </Tag>
  );
};

export default MathView;
