import { Fragment } from "react";
import { highlightSegments } from "../utils/taskSearch";

// Shows `text` with every search word wrapped in <mark>. The text is split into plain
// strings and rendered as React children, which React escapes, so a task title can never
// be interpreted as HTML (no dangerouslySetInnerHTML).
export function Highlight({ text, tokens }) {
  if (!text || tokens.length === 0) return text;
  return highlightSegments(text, tokens).map((segment, index) =>
    segment.match ? <mark key={index}>{segment.text}</mark> : <Fragment key={index}>{segment.text}</Fragment>
  );
}
