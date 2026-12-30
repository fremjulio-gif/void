/**
 * A note as the Notes app shows it: one block per line, the first one styled as the title.
 * Safari makes the same blocks itself when Return is pressed, so typing keeps the layout.
 */

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const isBlock = (node) => /^(DIV|P|LI)$/.test(node?.nodeName || '');

/** `wrap` returns the markup of a span of the text, used to mark the corrected card. */
export function noteHTML(text, wrap) {
  const source = String(text ?? '');
  const marked = wrap ? source.slice(0, wrap.from) + '\u0001' + source.slice(wrap.to) : source;
  return marked
    .split('\n')
    .map((line) => `<div>${escape(line).replace('\u0001', () => wrap.html) || '<br>'}</div>`)
    .join('');
}

export function readNote(field) {
  const lines = [''];
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (isBlock(node.previousSibling)) lines.push('');
      lines[lines.length - 1] += node.data;
    } else if (node.nodeName === 'BR') {
      // A lone <br> only holds an empty line open, a trailing one is Safari's filler
      if (node.nextSibling) lines.push('');
    } else {
      if (isBlock(node) && node.previousSibling) lines.push('');
      node.childNodes.forEach(walk);
    }
  };
  field.childNodes.forEach(walk);
  return lines.join('\n').replace(/\u00a0/g, ' ');
}

/** Character offset in the text of `readNote` → caret in the field. */
export function placeCaret(field, position) {
  const selection = window.getSelection();
  if (!selection) return;
  const before = readNote(field).slice(0, position).split('\n');
  const line = field.children[before.length - 1];
  if (!line) return;
  let remaining = before[before.length - 1].length;
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  let node;
  let target = [line, 0];
  while ((node = walker.nextNode())) {
    target = [node, Math.min(remaining, node.length)];
    if (remaining <= node.length) break;
    remaining -= node.length;
  }
  const range = document.createRange();
  range.setStart(...target);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Text typed outside any block (emptied note) goes back inside a first line. */
export function tidyNote(field) {
  if (isBlock(field.firstChild)) return;
  const selection = window.getSelection();
  const anchor = selection?.anchorNode;
  const offset = selection?.anchorOffset ?? 0;
  const line = document.createElement('div');
  while (field.firstChild && !isBlock(field.firstChild)) line.appendChild(field.firstChild);
  if (!line.firstChild) line.appendChild(document.createElement('br'));
  field.insertBefore(line, field.firstChild);
  if (document.activeElement !== field || !selection) return;
  const range = document.createRange();
  if (anchor && anchor !== field && line.contains(anchor)) range.setStart(anchor, offset);
  else range.setStart(line, 0);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}
