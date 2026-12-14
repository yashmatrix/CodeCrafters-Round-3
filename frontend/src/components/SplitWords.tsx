import { Fragment } from 'react';

/** Masked words for line reveals. Text still wraps and reads normally. */
export default function SplitWords({ text }: { text: string }) {
  return <>{text.split(' ').map((word, i) => <Fragment key={i}>{i > 0 && ' '}<span className="w"><span>{word}</span></span></Fragment>)}</>;
}
