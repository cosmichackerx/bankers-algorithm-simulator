/* Syntax highlighter and shared registry for Banker's Algorithm code templates (incl. C++) */
window.BANKER_CODE = window.BANKER_CODE || {};

window.highlightLine = function highlightLine(line, lang) {
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  var cIdx = lang === 'python' ? line.indexOf('#') : line.indexOf('//');
  var code = cIdx >= 0 ? line.slice(0, cIdx) : line;
  var cmt = cIdx >= 0 ? line.slice(cIdx) : '';

  var kw = lang === 'pseudo'
    ? /\b(function|for|each|in|if|else|while|return|repeat|until|true|false|and|not|ERROR|WAIT|SAFE|UNSAFE|GRANT|ROLLBACK)\b/g
    : lang === 'python'
      ? /\b(def|for|in|if|elif|else|while|return|True|False|and|not|range|len|all|any)\b/g
      : lang === 'cpp'
        ? /\b(bool|int|auto|const|for|if|else|while|return|true|false|std|vector|size_t)\b/g
        : /\b(function|const|let|var|for|if|else|while|return|true|false)\b/g;

  var out = esc(code).replace(/\b(\d+)\b/g, '<span class="tk-num">$1</span>');
  out = out.replace(kw, '<span class="tk-kw">$1</span>');
  if (cmt) out += '<span class="tk-cmt">' + esc(cmt) + '</span>';
  return out;
};
