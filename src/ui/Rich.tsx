/// <reference lib="esnext" />
import * as React from 'react';
import { Fragment, type ReactNode } from 'react';
import { splitNodes } from '../app/i18n';

/** A translated text with elements in its placeholders: text is the t() of 'Open {file}: ...', nodes are { file: <a ...>x.user.js</a> } */
export function Rich({ text, nodes }: { text: string; nodes: Record<string, ReactNode> }) {
  return <>{splitNodes(text, Object.keys(nodes)).map((p, i) => <Fragment key={i}>{'name' in p ? nodes[p.name] : p.text}</Fragment>)}</>;
}
