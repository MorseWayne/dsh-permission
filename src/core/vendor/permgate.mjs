// @mrweicodes/dsh-permgate 2.3.1, Copyright (c) 2025 MrWeiCodes; MIT (see THIRD-PARTY-NOTICES.md).
// Tree-shaken standalone lexer + destructive segment detector. No upstream policy or DSH runtime.

// @mrweicodes/dsh-permgate/shell-parse.js
var dict = (src) => Object.assign(/* @__PURE__ */ Object.create(null), src);
var EMPTY_DICT = Object.freeze(dict({}));
var DESTRUCTIVE_LABELS = /* @__PURE__ */ new Set([
  // 删除 / 销毁
  "rm",
  "rmdir",
  "del",
  "erase",
  "rd",
  "remove-item",
  "ri",
  "dd",
  "mkfs",
  "shred",
  "truncate",
  "wipefs",
  // 磁盘 / 分区
  "format",
  "diskpart",
  "fdisk",
  "parted",
  // 进程 / 电源
  "taskkill",
  "kill",
  "pkill",
  "killall",
  "stop-process",
  "stop-computer",
  "shutdown",
  "reboot",
  "halt",
  "poweroff",
  // 提权
  "sudo",
  "doas",
  "su",
  "pkexec",
  "runas",
  "gsudo",
  // 权限 / 属主
  "icacls",
  "takeown",
  "chmod",
  "chown",
  "chgrp",
  "set-executionpolicy",
  // 注册表 / WMI
  "reg delete",
  "wmic"
]);
var PRIV_PREFIXES = dict({ sudo: 1, doas: 1, su: 1, pkexec: 1, runas: 1, gsudo: 1 });
var GROUP_MEMBERS = dict({
  // 删除 / 销毁 —— 走半径档
  del: ["rm", "rmdir", "del", "erase", "rd", "remove-item", "ri", "dd", "mkfs", "shred", "truncate", "wipefs"],
  // 磁盘 / 分区 —— 走半径档
  disk: ["format", "diskpart", "fdisk", "parted"],
  // 进程 / 电源 —— 走组档（半径判据恒 null）
  proc: ["taskkill", "kill", "pkill", "killall", "stop-process"],
  power: ["stop-computer", "shutdown", "reboot", "halt", "poweroff"],
  // 提权 —— **两套都走**（见 RADIUS_GROUPS 的注释）。
  // 成员由 `PRIV_PREFIXES` 的键派生（顺序即该表的声明顺序，稳定）：本组与那张表是
  // 同一语义规则，手写两份必然漂移，而漂移方向 fail-open（见 PRIV_PREFIXES 的注释）。
  priv: Object.keys(PRIV_PREFIXES),
  // 权限 / 属主 —— 走半径档。注意它与 priv 是**两件事**（用户 2026-09-28 澄清）：
  //   提权改的是「当前进程以什么权限运行」（`sudo rm -rf /` 提升的是自己），
  //   权限变更改的是「目标文件的权限位」（`chmod 777 x.sh` 改的是 x.sh）。
  //   故 perm 不归 priv 档 —— 它天然适配半径判据（带系统目标判 system、带区内目标判 null）。
  perm: ["icacls", "takeown", "chmod", "chown", "chgrp", "set-executionpolicy"],
  // 注册表 / WMI —— 走组档
  reg: ["reg delete", "wmic"]
});
var GROUP_OF_LABEL = (() => {
  const m = /* @__PURE__ */ Object.create(null);
  for (const g of Object.keys(GROUP_MEMBERS)) {
    for (const l of GROUP_MEMBERS[g]) m[l] = g;
  }
  return m;
})();
var GROUP_TIER = dict({ proc: "proc", power: "power", priv: "priv", reg: "reg" });
var RADIUS_GROUPS = dict({ del: 1, disk: 1, perm: 1, priv: 1 });
var PURE_RADIUS_GROUPS = Object.keys(RADIUS_GROUPS).filter((g) => GROUP_TIER[g] === void 0);
var BARE_INTERACTIVE = dict({ diskpart: 1, parted: 1, dd: 1 });
var NON_PATH_ARG = dict({ "set-executionpolicy": 1 });
var DISKPART_SCRIPT_FLAGS = dict({ "/s": 1, "-s": 1 });
var PS_KEYWORDS = dict({ foreach: 1, if: 1, else: 1, elseif: 1, for: 1, while: 1, do: 1, until: 1, switch: 1, return: 1, function: 1, filter: 1, param: 1, begin: 1, process: 1, end: 1, try: 1, catch: 1, finally: 1, throw: 1, break: 1, continue: 1, trap: 1, in: 1, not: 1, and: 1, or: 1, class: 1, enum: 1, using: 1, exit: 1, dynamicparam: 1, data: 1 });
var BASH_KEYWORDS = dict({ then: 1, elif: 1, fi: 1, done: 1, esac: 1, time: 1, "!": 1, case: 1, select: 1, coproc: 1, "{": 1, "}": 1 });
var STATEMENT_KEYWORDS = dict(Object.assign({}, PS_KEYWORDS, BASH_KEYWORDS));
var ROUTER_CMDS = dict({ git: 1, npm: 1, pnpm: 1, yarn: 1, docker: 1, kubectl: 1, dotnet: 1, cargo: 1, go: 1, gh: 1, pip: 1, uv: 1, conda: 1, reg: 1 });
var ROUTER_OPT_VALUE = dict({ "-c": 1, "-C": 1, "--config": 1, "--config-env": 1, "--git-dir": 1, "--work-tree": 1, "--namespace": 1, "--exec-path": 1, "-H": 1, "--prefix": 1, "--cwd": 1, "--project": 1, "--registry": 1 });
var ROUTER_SUB_SCAN_MAX = 64;
var WRAPPERS = dict({ env: 1, timeout: 1, nice: 1, xargs: 1, command: 1, builtin: 1, exec: 1, nohup: 1, setsid: 1, stdbuf: 1, ionice: 1 });
var WRAPPER_VALUE_FLAGS = dict({
  env: dict({ "-u": 1, "-C": 1, "-S": 1, "--unset": 1, "--chdir": 1, "--split-string": 1, "--argv0": 1 }),
  timeout: dict({ "-s": 1, "-k": 1, "--signal": 1, "--kill-after": 1 }),
  nice: dict({ "-n": 1, "--adjustment": 1 }),
  xargs: dict({ "-n": 1, "-I": 1, "-i": 1, "-P": 1, "-L": 1, "-s": 1, "-d": 1, "-E": 1, "-a": 1, "--max-args": 1, "--replace": 1, "--max-procs": 1, "--max-lines": 1, "--max-chars": 1, "--delimiter": 1, "--eof": 1, "--arg-file": 1 }),
  stdbuf: dict({ "-i": 1, "-o": 1, "-e": 1, "--input": 1, "--output": 1, "--error": 1 }),
  ionice: dict({ "-c": 1, "-n": 1, "-p": 1, "-P": 1, "-u": 1, "--class": 1, "--classdata": 1, "--pid": 1, "--pgid": 1, "--uid": 1 })
});
var NESTED_INTERPRETERS = dict({ node: 1, deno: 1, bun: 1, python: 1, python3: 1, perl: 1, ruby: 1, php: 1, lua: 1, osascript: 1 });
var NESTED_SHELLS = dict({ sh: 1, bash: 1, zsh: 1, fish: 1, ksh: 1, dash: 1, cmd: 1, powershell: 1, pwsh: 1 });
var NESTED_EVAL = dict({ eval: 1, iex: 1, "invoke-expression": 1 });
var INLINE_PROGRAM_FLAG = /^(?:-c|-e|-E|--eval|--exec|--command|--print|-[A-Za-z]*[ceE])$/;
var BAD_LABEL_CHARS = /[$%{}()'"`*?<>|;&=]/;
var PWSH_ESCAPES = dict({
  n: "\n",
  r: "\r",
  t: "	",
  0: "\0",
  a: "\x07",
  b: "\b",
  e: "e",
  f: "\f",
  v: "\v"
});
var PWSH_TOKEN_BREAK = /[\s;|&(){},'"]/;
var PWSH_PARAMETER_TOKEN = /^-[?A-Za-z_][A-Za-z0-9_/\-!#$%*+<=>?@\\\]^`~]*$/;
var PWSH_PARAMETER_COLON_TAIL = /^-[A-Za-z_][A-Za-z0-9_/-]*:$/;
var PWSH_ACCESSOR_TAIL = /(?<!\.)(?:\.[A-Za-z_]\w*|(?<!\.)\.|::[A-Za-z_]\w*)$/;
var PWSH_QUOTED_TAIL = /["']$/;
function trailingDashRunAt(text, min) {
  let end = text.length;
  while (end > 0 && /\s/.test(text.charAt(end - 1))) end -= 1;
  let start = end;
  while (start > 0 && text.charCodeAt(start - 1) === 45) start -= 1;
  return end - start >= min ? start : -1;
}
var CC_PARAM_FIRST = 1;
var CC_PARAM_BODY = 2;
var CC_COLON_BODY = 4;
var CC_WORD = 8;
var CC_ALPHA_U = 16;
var CC_SPACE = 32;
var CHAR_CLASS = (() => {
  const t = new Uint8Array(128);
  for (let c = 0; c < 128; c += 1) {
    const ch = String.fromCharCode(c);
    let bits = 0;
    if (PWSH_PARAMETER_TOKEN.test("-" + ch)) bits |= CC_PARAM_FIRST;
    if (PWSH_PARAMETER_TOKEN.test("-a" + ch)) bits |= CC_PARAM_BODY;
    if (PWSH_PARAMETER_COLON_TAIL.test("-a" + ch + ":")) bits |= CC_COLON_BODY;
    if (ch !== "." && PWSH_ACCESSOR_TAIL.test(".a" + ch + "a")) bits |= CC_WORD;
    if (PWSH_ACCESSOR_TAIL.test("." + ch + "a")) bits |= CC_ALPHA_U;
    if (/\s/.test(ch)) bits |= CC_SPACE;
    t[c] = bits;
  }
  return t;
})();
var NON_ASCII_SPACE = (() => {
  const s = /* @__PURE__ */ new Set();
  const re = /\s/g;
  const CHUNK = 4096;
  for (let base = 128; base < 65536; base += CHUNK) {
    const n = Math.min(CHUNK, 65536 - base);
    let chunk = "";
    for (let i = 0; i < n; i += 1) chunk += String.fromCharCode(base + i);
    re.lastIndex = 0;
    let m = re.exec(chunk);
    while (m !== null) {
      s.add(base + m.index);
      re.lastIndex = m.index + 1;
      m = re.exec(chunk);
    }
  }
  return s;
})();
var charHas = (code, bit) => code >= 0 && (code < 128 ? (CHAR_CLASS[code] & bit) !== 0 : bit === CC_SPACE && NON_ASCII_SPACE.has(code));
var EMPTY_WORD_SHAPE = {
  len: 0,
  c0: -1,
  c1: -1,
  cLast: -1,
  cSecondLast: -1,
  bodyOk: true,
  colonOk: true,
  runW: 0,
  runFirst: -1,
  preRun: -1,
  prePreRun: -1,
  dblColonPrev: -1,
  lastOpenIdx: -1,
  lastCloseAny: -1,
  closeBeforeLast: -1
};
function newWordShape() {
  return Object.assign({}, EMPTY_WORD_SHAPE);
}
function resetWordShape(s) {
  Object.assign(s, EMPTY_WORD_SHAPE);
}
function pushWordShape(s, code) {
  const L = s.len;
  const oldLast = s.cLast;
  const oldSecondLast = s.cSecondLast;
  if (L === 0) s.c0 = code;
  else if (L === 1) s.c1 = code;
  s.cSecondLast = oldLast;
  s.cLast = code;
  if (L >= 3) {
    s.bodyOk = s.bodyOk && charHas(oldLast, CC_PARAM_BODY);
    s.colonOk = s.colonOk && charHas(oldLast, CC_COLON_BODY);
  }
  if (charHas(code, CC_WORD)) {
    if (s.runW === 0) {
      s.runFirst = code;
      s.preRun = oldLast;
      s.prePreRun = oldSecondLast;
    }
    s.runW += 1;
  } else {
    s.runW = 0;
    s.runFirst = -1;
    s.preRun = -1;
    s.prePreRun = -1;
  }
  if (code === 58 && oldLast === 58) s.dblColonPrev = oldSecondLast;
  if (code === 91 && oldLast !== 46) s.lastOpenIdx = L;
  s.closeBeforeLast = s.lastCloseAny;
  if (code === 93) s.lastCloseAny = L;
  s.len = L + 1;
}
function paramTokenOf(s) {
  if (s.len < 2 || s.c0 !== 45 || !charHas(s.c1, CC_PARAM_FIRST)) return false;
  return s.len < 3 || s.bodyOk && charHas(s.cLast, CC_PARAM_BODY);
}
function colonTailOf(s) {
  return s.len >= 3 && s.c0 === 45 && charHas(s.c1, CC_ALPHA_U) && s.colonOk && s.cLast === 58;
}
function accessorTailOf(s) {
  if (s.runW >= 1 && charHas(s.runFirst, CC_ALPHA_U)) {
    if (s.preRun === 46 && s.prePreRun !== 46) return true;
    if (s.preRun === 58 && s.prePreRun === 58 && s.dblColonPrev !== 46) return true;
  }
  return s.cLast === 46 && s.cSecondLast !== 46;
}
function bracketAccessorTailOf(s) {
  return s.cLast === 93 && s.lastOpenIdx > s.closeBeforeLast;
}
function paramColonTailOf(s) {
  if (s.len < 3 || s.cLast !== 58 || s.c0 !== 45 || !charHas(s.c1, CC_PARAM_FIRST)) return false;
  return s.bodyOk;
}
var SCRATCH_SHAPE = newWordShape();
function paramTokenWithNext(s, code) {
  const t = SCRATCH_SHAPE;
  Object.assign(t, s);
  pushWordShape(t, code);
  return paramTokenOf(t);
}
function pwshEscapeBoundaryAt(shape, typed, lastIsQuote, groupClose, at) {
  if (shape.len === 0) return { level: "word", open: false };
  if (paramTokenOf(shape)) return { level: "segment", open: true };
  const closed = colonTailOf(shape) || typed && (accessorTailOf(shape) || bracketAccessorTailOf(shape) || lastIsQuote) || groupClose === at - 1;
  if (closed) return { level: "word", open: false };
  const closedLoose = charHas(shape.cLast, CC_SPACE) || paramColonTailOf(shape);
  return { level: "none", open: !closedLoose };
}
function labelTokenIsQuotedLiteral(text) {
  const t = String(text == null ? "" : text);
  if (!t) return false;
  if (!/\s/.test(t) || !/[\\/]/.test(t)) return false;
  if (looksLikeExplicitPath(t)) return false;
  const s = t.trim();
  const head = commandNameOf(t);
  let dash = 0;
  while (dash < s.length && s.charCodeAt(dash) === 45) dash += 1;
  const next = s.charAt(dash);
  const plainDirLead = dash === 1 && /[A-Za-z0-9]/.test(next);
  const decorLead = dash > 0 && next !== "/" && next !== "\\" && !plainDirLead;
  const tailAt = trailingDashRunAt(head, 2);
  const bare = tailAt >= 0 ? head.slice(0, tailAt).trim() : "";
  const bareIsCommand = /^[\x21-\x7E]+$/.test(bare) || DESTRUCTIVE_LABELS.has(bare);
  const fenced = decorLead && tailAt >= 0 && !bareIsCommand;
  const tail1At = trailingDashRunAt(head, 1);
  const bareAt1 = tail1At >= 0 ? head.slice(0, tail1At).trim() : "";
  if (!(/^-+\s/.test(s) && trailingDashRunAt(s, 1) >= 0 && !DESTRUCTIVE_LABELS.has(bareAt1)) && !fenced) return false;
  return !head || /\s/.test(head) && !DESTRUCTIVE_LABELS.has(head) || BAD_LABEL_CHARS.test(head);
}
var LABEL_ASSIGN_PWSH = /^\$[A-Za-z_][A-Za-z0-9_]*=/;
function pwshRightIsValue(words, token) {
  const raw = Array.isArray(words) ? words[SEG_TEXT] : void 0;
  const text = typeof raw === "string" && raw ? raw : String(token == null ? "" : token);
  const m = LABEL_ASSIGN_PWSH.exec(text);
  if (!m) return false;
  const right = text.slice(m[0].length).replace(/^\s+/, "");
  if (!right) return true;
  const c = right[0];
  if (c === "'" || c === '"') return true;
  if (/[\\/]/.test(right)) return false;
  if (c >= "0" && c <= "9") return true;
  if ("$(@[!,.".indexOf(c) !== -1) return true;
  if (c === "-" || c === "+" || c === "~") return true;
  return false;
}
function bashLeftIsAssign(words, token) {
  const m = LEAD_ASSIGN.exec(String(token));
  if (!m) return false;
  const raw = Array.isArray(words) ? words[SEG_TEXT] : void 0;
  if (typeof raw !== "string" || !raw) return false;
  const nameEq = m[0];
  for (let at = raw.indexOf(nameEq); at !== -1; at = raw.indexOf(nameEq, at + nameEq.length)) {
    if (at === 0 || /\s/.test(raw.charAt(at - 1))) {
      const opaqueHeadAt = words[SEG_OPAQUE_AT];
      if (typeof opaqueHeadAt === "number" && opaqueHeadAt < at) return false;
      const opaqueTargetAt = words[SEG_OPAQUE_TARGET];
      if (typeof opaqueTargetAt === "number") return false;
      if (words[SEG_OPAQUE_PAYLOAD] === 1) return false;
      let k = at - 1;
      while (k >= 0 && /\s/.test(raw.charAt(k))) k -= 1;
      if (k < 0 || !/[\n\r;|&(){}<>]/.test(raw.charAt(k))) return true;
    }
  }
  return false;
}
var SEG_SHELL = Symbol("dshSegmentShell");
var SEG_TEXT = Symbol("dshSegmentText");
var SEG_OPAQUE_AT = Symbol("dshSegmentOpaqueAt");
var SEG_OPAQUE_TARGET = Symbol("dshSegmentOpaqueTarget");
var SEG_OPAQUE_PAYLOAD = Symbol("dshSegmentOpaquePayload");
function shellOfWords(words, shell) {
  if (shell === "pwsh" || shell === "bash") return shell;
  if (Array.isArray(words)) {
    const s = words[SEG_SHELL];
    if (s === "pwsh" || s === "bash") return s;
  }
  return "bash";
}
var EMPTY_COMMAND_REASON = "the command line contains no command";
function matchAt(re, input, index) {
  re.lastIndex = index;
  const m = re.exec(input);
  return m === null ? void 0 : m[0];
}
function commandNameOf(text) {
  let t = String(text == null ? "" : text).trim();
  if (!t) return "";
  const idx = Math.max(t.lastIndexOf("/"), t.lastIndexOf("\\"));
  if (idx >= 0) t = t.slice(idx + 1);
  t = t.replace(/\.(?:exe|cmd|bat|com|ps1)$/i, "");
  return t.toLowerCase();
}
function looksLikeExplicitPath(token) {
  const t = String(token == null ? "" : token);
  if (!t) return false;
  if (t.startsWith("/") || t.startsWith(".") || t.startsWith("~") || /^[A-Za-z]:[\\/]/.test(t) || /^\\\\/.test(t)) return true;
  for (let i = 0; i + 1 < t.length; i += 1) {
    if (t.charCodeAt(i) !== 46 || t.charCodeAt(i + 1) !== 46) continue;
    const before = i === 0 || t.charCodeAt(i - 1) === 47 || t.charCodeAt(i - 1) === 92;
    if (!before) continue;
    const after = i + 2 === t.length || t.charCodeAt(i + 2) === 47 || t.charCodeAt(i + 2) === 92;
    if (after) return true;
  }
  return false;
}
var LEAD_ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*=/;
function unwrapWords(words) {
  const arr = Array.isArray(words) ? words : [];
  const r = unwrapWordsFrom(arr, 0);
  if (r.opaque) return { words: r.words, opaque: true };
  return { words: arr.slice(r.base), opaque: false };
}
function unwrapWordsFrom(current, start) {
  const w = current;
  let base = start > 0 ? start : 0;
  while (w.length - base > 1 && LEAD_ASSIGN.test(String(w[base]))) base += 1;
  for (let depth = 0; depth < 4; depth += 1) {
    const name = commandNameOf(w[base]);
    if (!WRAPPERS[name]) break;
    let index = base + 1;
    while (index < w.length) {
      const token = String(w[index]);
      if (name === "env" && LEAD_ASSIGN.test(token)) {
        index += 1;
        continue;
      }
      if (!token.startsWith("-")) break;
      if (base > 0 && (name === "env" && (token === "-S" || token === "--split-string") || name === "command" && (token === "-v" || token === "-V"))) current = w.slice(base);
      if (name === "env" && (token === "-S" || token === "--split-string")) return { words: current, opaque: true };
      if (name === "command" && (token === "-v" || token === "-V")) return { words: current, opaque: true };
      const valueFlags = WRAPPER_VALUE_FLAGS[name] || EMPTY_DICT;
      if (valueFlags[token]) index += 1;
      index += 1;
    }
    if (name === "timeout" && /^[0-9]+(?:\.[0-9]+)?[smhd]?$/.test(String(w[index] == null ? "" : w[index]))) index += 1;
    if (index >= w.length) break;
    base = index;
  }
  return { words: current, base, opaque: false };
}
function segmentLabel(words, shell) {
  return segmentLabelFrom(words, 0, shell);
}
function segmentLabelFrom(words, start, shell) {
  const sh = shellOfWords(words, shell);
  const u = unwrapWordsFrom(Array.isArray(words) ? words : [], start);
  if (u.opaque) return "";
  const w = u.words;
  let idx = u.base;
  if (idx >= w.length) return "";
  if (labelTokenIsQuotedLiteral(w[idx])) return "";
  if (w.length === 1 && (sh === "pwsh" ? pwshRightIsValue(words, w[0]) : bashLeftIsAssign(words, w[0]))) return "";
  const rawHead = String(w[idx]);
  if (/^-/.test(rawHead) && !/[\\/]/.test(rawHead)) return "";
  let head = commandNameOf(w[idx]);
  if (!head || BAD_LABEL_CHARS.test(head)) return "";
  for (let guard = 0; guard < 8; guard += 1) {
    if (!STATEMENT_KEYWORDS[head]) break;
    {
      let nx = idx + 1;
      try {
        const s = skipPrefixArgs(w, idx + 1, head);
        if (s > nx) nx = s;
      } catch (e) {
      }
      if (nx > idx + 1) {
        idx = nx - 1;
        head = commandNameOf(w[idx]);
      }
    }
    let found = -1;
    for (let j = idx + 1; j < w.length; j++) {
      const t = commandNameOf(w[j]);
      if (!t || BAD_LABEL_CHARS.test(t)) continue;
      if (STATEMENT_KEYWORDS[t]) {
        let nx = j + 1;
        try {
          const s = skipPrefixArgs(w, j + 1, t);
          if (s > nx) nx = s;
        } catch (e) {
        }
        j = nx - 1;
        continue;
      }
      found = j;
      break;
    }
    if (found < 0) return "";
    idx = found;
    head = commandNameOf(w[idx]);
    const rest = unwrapWordsFrom(w, idx);
    if (!rest.opaque && rest.base < w.length && commandNameOf(w[rest.base]) !== head) {
      idx = rest.base;
      head = commandNameOf(w[idx]);
    }
  }
  if (!ROUTER_CMDS[head]) return head;
  for (let j = idx + 1; j < w.length; j++) {
    const raw = String(w[j]);
    if (raw.startsWith("-")) {
      if (ROUTER_OPT_VALUE[raw]) j++;
      continue;
    }
    const sub = commandNameOf(raw);
    if (!sub || BAD_LABEL_CHARS.test(sub)) continue;
    return head + " " + sub;
  }
  return head;
}
var FIND_EXEC_FLAGS = dict({ "-exec": 1, "-execdir": 1, "-ok": 1, "-okdir": 1 });
var FIND_DELETE_FLAG = "-delete";
function headLabelAt(w, start, addWidened, addLabel, headPrefix, shell) {
  const PH = (t) => t === "{}" || t === ";" || t === "+";
  let st = start;
  let cn = "";
  while (st < w.length) {
    cn = commandNameOf(w[st]);
    if (!PH(cn) && cn) break;
    st += 1;
  }
  if (st >= w.length) return "";
  if (BAD_LABEL_CHARS.test(cn)) return "";
  const head = pushHeadLabels(w, st, addWidened, addLabel, true, headPrefix, shell);
  if (!head || PH(head)) return "";
  if (BAD_LABEL_CHARS.test(head)) return "";
  if (head && headPrefix && head !== headPrefix) addWidened(head);
}
function pushHeadLabels(w, start, addWidened, addLabel, headWordOnly, headPrefix, shell) {
  const widen = addWidened;
  const push = addLabel;
  const first = commandNameOf(w[start]);
  if (!first) return "";
  push(first);
  if (headPrefix && first !== headPrefix && PRIV_PREFIXES[first] === 1) widen(first);
  if (PRIV_PREFIXES[first] !== 1) return first;
  let i = start;
  for (let guard = 0; guard <= w.length && i < w.length; guard += 1) {
    const cur = commandNameOf(w[i]);
    if (i + 1 < w.length && LEAD_ASSIGN.test(String(w[i]))) {
      i += 1;
      continue;
    }
    if (!cur || PRIV_PREFIXES[cur] !== 1 && WRAPPERS[cur] !== 1 && STATEMENT_KEYWORDS[cur] !== 1) break;
    if (STATEMENT_KEYWORDS[cur] === 1) {
      let nx = i + 1;
      try {
        const s = skipPrefixArgs(w, i + 1, cur);
        if (s > nx) nx = s;
      } catch (e) {
      }
      i = nx > i ? nx : i + 1;
      continue;
    }
    if (cur !== first) {
      push(cur);
      if (cur !== headPrefix) widen(cur);
    }
    const at = skipPrefixArgs(w, i + 1, cur);
    let next = at;
    if (PRIV_VALUE_IS_COMMAND[cur] === 1) {
      if (next < w.length) {
        try {
          const s = privOperandSkip(w, cur, i + 1, next);
          if (s > next) next = s;
        } catch (e) {
        }
      }
      if (next <= at) {
        let operand = false;
        try {
          operand = isPrivOperandWord(w, cur, at);
        } catch (e) {
        }
        if (operand) return first;
        next = at;
      }
    }
    if (next >= w.length) return first;
    i = next;
  }
  const headRaw = segmentLabelFrom(w, i, shell);
  const head = headWordOnly ? String(headRaw).split(" ")[0] : headRaw;
  if (!head || head === first) return first;
  push(head);
  widen(head);
  return head;
}
function segmentLabels(words, shell) {
  return segmentLabelsCore(words, shell).labels;
}
function segmentLabelsCore(words, shell) {
  const sh = shellOfWords(words, shell);
  const main = segmentLabel(words, sh);
  const out = main ? [main] : [];
  const widened = [];
  const widenedSet = /* @__PURE__ */ new Set();
  const addWidened = (name) => {
    if (name && !widenedSet.has(name)) {
      widenedSet.add(name);
      widened.push(name);
    }
  };
  const outSet = new Set(main ? [main] : []);
  const addLabel = (name) => {
    if (name && !outSet.has(name)) {
      outSet.add(name);
      out.push(name);
    }
  };
  const u = unwrapWords(words);
  if (u.opaque || !u.words.length) return { labels: out, widened, widenedSet };
  const w = u.words;
  let headLabel = "";
  {
    if (PRIV_PREFIXES[main] === 1) {
      const at = w.findIndex((t) => commandNameOf(t) === main);
      if (at >= 0) headLabel = pushHeadLabels(w, at, addWidened, addLabel, void 0, void 0, sh);
    }
  }
  const findHead = headLabel || main;
  if (findHead !== "find") return { labels: out, widened, widenedSet };
  let start = 0;
  for (let i = 0; i < w.length; i += 1) {
    if (commandNameOf(w[i]) === "find") {
      start = i;
      break;
    }
  }
  let hasFindAction = false;
  for (let j = start + 1; j < w.length; j += 1) {
    const tk = String(w[j]);
    if (tk === FIND_DELETE_FLAG || FIND_EXEC_FLAGS[tk]) {
      hasFindAction = true;
      break;
    }
  }
  if (!hasFindAction) return { labels: out, widened, widenedSet };
  const synthWidened = !!headLabel;
  const headPrefixOf = PRIV_PREFIXES[main] === 1 ? main : "";
  for (let j = start + 1; j < w.length; j += 1) {
    const token = String(w[j]);
    if (token === FIND_DELETE_FLAG) {
      addLabel("rm");
      if (synthWidened) addWidened("rm");
      continue;
    }
    if (!FIND_EXEC_FLAGS[token]) continue;
    const firstTok = String(w[j + 1] == null ? "" : w[j + 1]);
    if (!/^[A-Za-z_][A-Za-z0-9_]*=/.test(firstTok) && WRAPPERS[commandNameOf(firstTok)] !== 1) {
      headLabelAt(w, j + 1, addWidened, addLabel, headPrefixOf, sh);
    } else {
      const u2 = unwrapWordsFrom(w, j + 1);
      if (u2.opaque || u2.base >= w.length) continue;
      headLabelAt(w, u2.base, addWidened, addLabel, headPrefixOf, sh);
    }
  }
  return { labels: out, widened, widenedSet };
}
function isDestructiveLabel(label) {
  const l = String(label == null ? "" : label).trim().toLowerCase();
  return !!l && DESTRUCTIVE_LABELS.has(l);
}
function isDestructiveSegment(words, shell) {
  return segmentLabels(words, shell).some((l) => isDestructiveLabel(l));
}
var PRIV_VALUE_FLAGS = dict({
  sudo: dict({ "-u": 1, "-g": 1, "-p": 1, "-C": 1, "-U": 1, "-h": 1, "-r": 1, "-t": 1, "--user": 1, "--group": 1, "--prompt": 1, "--close-from": 1, "--other-user": 1, "--host": 1, "--role": 1, "--type": 1 }),
  doas: dict({ "-u": 1, "-C": 1 }),
  pkexec: dict({ "--user": 1 }),
  gsudo: dict({ "-u": 1, "--user": 1 }),
  runas: dict({}),
  su: dict({})
});
var PRIV_VALUE_IS_COMMAND = dict({ su: 1, runas: 1 });
function skipPrefixArgs(w, start, name) {
  let j = start;
  const valueFlags = PRIV_VALUE_FLAGS[name] || WRAPPER_VALUE_FLAGS[name] || EMPTY_DICT;
  while (j < w.length) {
    const token = String(w[j]);
    if (name === "env" && /^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) {
      j += 1;
      continue;
    }
    if (token.charCodeAt(0) !== 45) break;
    if (FIND_EXEC_FLAGS[token] === 1) break;
    if (valueFlags[token]) j += 1;
    j += 1;
  }
  if (name === "timeout" && /^[0-9]+(?:\.[0-9]+)?[smhd]?$/.test(String(w[j] == null ? "" : w[j]))) j += 1;
  return j;
}
var PRIV_COMMAND_VALUE_FLAGS = dict({ "-c": 1, "--command": 1 });
var isPrivCommandValueFlag = (t) => PRIV_COMMAND_VALUE_FLAGS[t] === 1;
var RUNAS_SWITCHES = dict({
  "/noprofile": 1,
  "/profile": 1,
  "/savecred": 1,
  "/netonly": 1,
  "/env": 1,
  "/smartcard": 1,
  "/showtrustlevels": 1,
  "/trustlevel": 1
});
function privValueFlagBetween(w, from, upto) {
  let joinedProtects = -1;
  for (let k = from; k < upto; k += 1) {
    const t = String(w[k]);
    if (isPrivCommandValueFlag(t)) return true;
    if (t.indexOf("--command=") === 0) {
      if (joinedProtects < 0) {
        joinedProtects = upto < w.length && mayYieldRadiusTier(String(w[upto]), void 0) ? 1 : 0;
      }
      if (joinedProtects === 1) return true;
    }
  }
  return false;
}
function routerSubLabelOf(w, idx) {
  const n = commandNameOf(w[idx]);
  if (!ROUTER_CMDS[n]) return "";
  const stop = Math.min(w.length, idx + 1 + ROUTER_SUB_SCAN_MAX * 2 + 8);
  let valueOpts = 0;
  for (let t = idx + 1; t < stop; t += 1) {
    const rawTok = String(w[t]);
    if (/\s/.test(rawTok)) return "";
    if (rawTok.charAt(0) === "-") {
      if (ROUTER_OPT_VALUE[rawTok]) {
        valueOpts += 1;
        if (valueOpts > ROUTER_SUB_SCAN_MAX) return "";
        t += 1;
      }
      continue;
    }
    const sub = commandNameOf(rawTok);
    if (!sub || BAD_LABEL_CHARS.test(sub)) continue;
    return n + " " + sub;
  }
  return "";
}
function isTargetEatingNameIn(w, idx, name) {
  if (isDestructiveLabel(name)) return true;
  if (PAYLOAD_CARRIERS[name] === 1) return true;
  return isDestructiveLabel(routerSubLabelOf(w, idx));
}
function isPrivOperandWord(w, prefix, next) {
  if (PRIV_VALUE_IS_COMMAND[prefix] !== 1) return false;
  if (next >= w.length) return false;
  const t = String(w[next]);
  if (isPrivCommandValueFlag(t)) return false;
  const name = commandNameOf(w[next]);
  if (!name) return false;
  if (WRAPPERS[name] === 1 || PRIV_PREFIXES[name] === 1 || STATEMENT_KEYWORDS[name]) return false;
  return !isTargetEatingNameIn(w, next, name);
}
function isOperandShapedWord(token) {
  const t = String(token == null ? "" : token);
  if (!t) return false;
  if (t.charCodeAt(0) === 45) return true;
  return t.charCodeAt(0) === 47 && /^\/[a-z]/i.test(t) && t.indexOf("/", 1) === -1 && t.indexOf(":") !== -1;
}
function isRunasSwitchShapedWord(token) {
  const t = String(token == null ? "" : token);
  if (!t) return false;
  if (t.charCodeAt(0) === 45) return true;
  if (t.charCodeAt(0) !== 47 || !/^\/[a-z]/i.test(t) || t.indexOf("/", 1) !== -1) return false;
  return t.indexOf(":") !== -1 || RUNAS_SWITCHES[t.toLowerCase()] === 1;
}
function isPrivOperandToken(w, prefix, from, next) {
  if (PRIV_VALUE_IS_COMMAND[prefix] !== 1) return false;
  if (next < from || next >= w.length) return false;
  if (privValueFlagBetween(w, from, next)) return false;
  return isPrivOperandWord(w, prefix, next);
}
function privOperandSkip(w, prefix, from, at) {
  if (at >= w.length || !isPrivOperandToken(w, prefix, from, at)) return at;
  let k = at;
  const operandShaped = prefix === "runas" ? isRunasSwitchShapedWord : isOperandShapedWord;
  while (k < w.length && isPrivOperandWord(w, prefix, k) && (k === at || operandShaped(w[k]))) k += 1;
  if (k >= w.length) return at;
  const after = String(w[k]);
  const afterName = after && !/\s/.test(after) ? commandNameOf(after) : "";
  if (!afterName) return at;
  const isTargetEatingName = (n, idx) => !/[/\\]/.test(String(w[idx])) && isTargetEatingNameIn(w, idx, n);
  if (isPrivCommandValueFlag(String(w[k])) && k + 1 < w.length) {
    const vt = String(w[k + 1]);
    if (!/\s/.test(vt)) {
      const vn = commandNameOf(w[k + 1]);
      if (vn && (isTargetEatingName(vn, k + 1) || STATEMENT_KEYWORDS[vn])) return k + 1;
    }
  }
  const isKeywordWord = (n, idx) => STATEMENT_KEYWORDS[n] && !/[/\\]/.test(String(w[idx]));
  if (!isKeywordWord(afterName, k) && WRAPPERS[afterName] !== 1 && PRIV_PREFIXES[afterName] !== 1) {
    return isTargetEatingName(afterName, k) ? k : at;
  }
  let m = k;
  for (let guard = 0; guard <= w.length && m < w.length; guard += 1) {
    const t = String(w[m]);
    const tn = /\s/.test(t) ? "" : commandNameOf(t);
    if (!tn) return at;
    if (isKeywordWord(tn, m)) {
      let nx = m + 1;
      try {
        const s = skipPrefixArgs(w, m + 1, tn);
        if (s > nx) nx = s;
      } catch (e) {
      }
      m = nx > m ? nx : m + 1;
      continue;
    }
    if (WRAPPERS[tn] === 1 || PRIV_PREFIXES[tn] === 1) {
      let nx = m + 1;
      try {
        const s = skipPrefixArgs(w, m + 1, tn);
        if (s > nx) nx = s;
      } catch (e) {
      }
      m = nx > m ? nx : m + 1;
      continue;
    }
    if (isTargetEatingName(tn, m)) return m;
    return at;
  }
  return at;
}
function commandHeadEnd(words) {
  const w = Array.isArray(words) ? words : [];
  const n = w.length;
  let j = 0;
  let sawPrefix = false;
  let prevPrefix = "";
  while (n - j > 1 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(String(w[j]))) j += 1;
  for (let guard = 0; guard <= n && j < n; guard += 1) {
    const raw = String(w[j]);
    if (/\s/.test(raw)) break;
    const base = commandNameOf(w[j]);
    if (!base) break;
    if (WRAPPERS[base] === 1 || PRIV_PREFIXES[base] === 1) {
      const next = skipPrefixArgs(w, j + 1, base);
      const at = next > j ? next : j + 1;
      j = at < n ? privOperandSkip(w, base, j + 1, at) : at;
      sawPrefix = true;
      prevPrefix = base;
      continue;
    }
    const bare = !/[/\\]/.test(String(w[j]));
    if (sawPrefix && !PRIV_VALUE_IS_COMMAND[prevPrefix] || isDestructiveLabel(base) || bare && isTargetEatingNameIn(w, j, base)) j += 1;
    break;
  }
  return j;
}
var PAYLOAD_CARRIERS = dict(Object.assign({ find: 1 }, WRAPPERS));
function splitQuotedTokens(text) {
  const out = [];
  let seg = [];
  let cur = "";
  let quote = null;
  let has = false;
  const flushTok = () => {
    if (cur || has) {
      seg.push(cur);
      cur = "";
      has = false;
    }
  };
  const flushSeg = () => {
    flushTok();
    if (seg.length) {
      out.push(seg);
      seg = [];
    }
  };
  for (const ch of String(text)) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
      has = true;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (ch === "\n" || ch === "\r" || ch === ";" || ch === "|" || ch === "&" || ch === "(" || ch === ")" || ch === "{" || ch === "}" || ch === "<" || ch === ">") {
      flushSeg();
    } else if (ch === " " || ch === "	" || ch === "\f" || ch === "\v") {
      flushTok();
    } else {
      cur += ch;
      has = true;
    }
  }
  flushSeg();
  return out;
}
var BASH_EXPANSION = /\$[A-Za-z_][A-Za-z0-9_]*/y;
var PWSH_EXPANSION = /\$(?:env:)?[A-Za-z_][A-Za-z0-9_]*/y;
var CMD_VARIABLE = /%[A-Za-z_][A-Za-z0-9_()]*%/y;
var CMD_VARIABLE_RE = new RegExp(CMD_VARIABLE.source);
var DESCRIPTOR_DUPLICATION = /[<>]&\s*(?:[0-9]+|-)/y;
var REDIRECT_OPERATOR = /(?:>>|>\||>&|<&|>|<)/y;
function readExpansion(input, index, shell) {
  const next = input[index + 1];
  if (next === "(" || next === "'" || next === '"') return void 0;
  if (next === "{") {
    const end = input.indexOf("}", index + 2);
    if (end < 0) return void 0;
    const body = input.slice(index + 2, end);
    if (/[($`]/.test(body)) return void 0;
    return input.slice(index, end + 1);
  }
  const m = matchAt(shell === "pwsh" ? PWSH_EXPANSION : BASH_EXPANSION, input, index);
  return m === void 0 ? "$" : m;
}
function readPwshEscape(input, index, inQuote, boundary, shape) {
  const next = input[index + 1];
  const open = boundary !== void 0 && boundary !== null && boundary.open === true;
  if (boundary && boundary.level === "segment" && next !== void 0 && next !== "\n" && next !== "\r") {
    return paramTokenWithNext(shape, next.charCodeAt(0)) ? { raw: "`" + next, value: "`" + next, continuation: false } : { raw: "`", value: "`", continuation: false };
  }
  if (next === void 0) {
    if (inQuote) return null;
    const prev = input[index - 1];
    if (prev === void 0 || PWSH_TOKEN_BREAK.test(prev)) return null;
    return { raw: "`", value: "`", continuation: false };
  }
  if (next === "\n") return { raw: "`\n", value: "\n", continuation: true };
  if (next === "\r") {
    if (open) return { raw: "`\r", value: "\r", continuation: true };
    const raw = input[index + 2] === "\n" ? "`\r\n" : "`\r";
    return { raw, value: "\n", continuation: true };
  }
  const mapped = PWSH_ESCAPES[next];
  return { raw: "`" + next, value: mapped === void 0 ? next : mapped, continuation: false };
}
function skipBalanced(input, start, open, close) {
  let depth = 0;
  for (let i = start; i < input.length; i += 1) {
    const c = input[i];
    if (c === "\\") {
      i += 1;
      continue;
    }
    if (c === "'") {
      const e = input.indexOf("'", i + 1);
      if (e < 0) return -1;
      i = e;
      continue;
    }
    if (c === '"') {
      let e = -1;
      for (let j = i + 1; j < input.length; j += 1) {
        if (input[j] === "\\") {
          j += 1;
          continue;
        }
        if (input[j] === '"') {
          e = j;
          break;
        }
      }
      if (e < 0) return -1;
      i = e;
      continue;
    }
    if (c === open) depth += 1;
    else if (c === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}
function stripLineContinuations(src, sh) {
  if (sh !== "bash" || src.indexOf("\\\n") < 0) return src;
  const isWordBreak = (c) => c === " " || c === "	" || c === "\n" || c === "\r" || c === ";" || c === "|" || c === "&" || c === "(" || c === ")" || c === "<" || c === ">";
  const out = [];
  let wordStart = true;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (c === "'") {
      out.push(c);
      for (i += 1; i < src.length; i += 1) {
        out.push(src[i]);
        if (src[i] === "'") break;
      }
      wordStart = false;
      continue;
    }
    if (c === '"') {
      out.push(c);
      for (i += 1; i < src.length; i += 1) {
        const d = src[i];
        if (d === "\\") {
          if (src[i + 1] === "\n") {
            i += 1;
            continue;
          }
          out.push(d);
          if (i + 1 < src.length) {
            i += 1;
            out.push(src[i]);
          }
          continue;
        }
        out.push(d);
        if (d === '"') break;
      }
      wordStart = false;
      continue;
    }
    if (c === "#" && wordStart) {
      for (; i < src.length; i += 1) {
        out.push(src[i]);
        if (src[i] === "\n") break;
      }
      wordStart = true;
      continue;
    }
    const splitHeredoc = c === "\\" && src[i + 1] === "\n" && out[out.length - 1] === "<" && src[i + 2] === "<";
    if (c === "\\" && src[i + 1] === "\n" && !splitHeredoc) {
      i += 1;
      continue;
    }
    out.push(c);
    if (c === "\\" && i + 1 < src.length) {
      i += 1;
      out.push(src[i]);
      wordStart = false;
      continue;
    }
    wordStart = isWordBreak(c);
  }
  return out.join("");
}
function decomposeCommand(source, shell) {
  const sh = shell === "pwsh" ? "pwsh" : "bash";
  const input = stripLineContinuations(String(source == null ? "" : source), sh);
  const segments = [];
  let words = [];
  let writeTargets = [];
  let readTargets = [];
  let segText = "";
  let wordText = "";
  const wordShape = newWordShape();
  let started = false;
  let dynamic = false;
  let tokenTyped = false;
  let lastGroupClose = -1;
  let segDynamic = false;
  let segOpaque = null;
  let segOpaqueTexts = [];
  let segOpaqueHeadAt = -1;
  let segOpaqueTargetCand = -1;
  let segOpaqueTargetAt = -1;
  let opaqueTargetSwallow = false;
  let segOpaquePayloadInline = false;
  let pending;
  let nextOp = "start";
  let ampAfterContent = false;
  let ampTargetMissing = false;
  let redirectOpaqueTarget = "none";
  let quote;
  let segEndsWithSpace = true;
  let segLastIsQuote = false;
  const pushText = (s) => {
    segText += s;
    segEndsWithSpace = false;
    if (s) segLastIsQuote = PWSH_QUOTED_TAIL.test(s);
  };
  const addWord = (s) => {
    wordText += s;
    for (let i = 0; i < s.length; i += 1) pushWordShape(wordShape, s.charCodeAt(i));
  };
  const resetWord = () => {
    wordText = "";
    resetWordShape(wordShape);
  };
  const pushSpace = () => {
    if (segText && !segEndsWithSpace) {
      segText += " ";
      segEndsWithSpace = true;
      segLastIsQuote = false;
    }
  };
  const flushWord = () => {
    if (!started) {
      tokenTyped = false;
      return;
    }
    const w = wordText;
    if (opaqueTargetSwallow) {
      opaqueTargetSwallow = false;
      if (segOpaqueTargetAt < 0 && !LEAD_ASSIGN.test(String(w))) segOpaqueTargetAt = segOpaqueTargetCand;
    }
    if (pending === "write") writeTargets.push(w);
    else if (pending === "read") readTargets.push(w);
    else words.push(w);
    pending = void 0;
    resetWord();
    started = false;
    dynamic = false;
    tokenTyped = false;
  };
  const segHasContent = () => started || words.length > 0 || writeTargets.length > 0 || readTargets.length > 0 || segOpaque !== null;
  const flushSegment = () => {
    flushWord();
    const text = segText.trim();
    const hasContent = segHasContent();
    if (hasContent) {
      words[SEG_SHELL] = sh;
      words[SEG_TEXT] = text;
      if (segOpaqueHeadAt >= 0) words[SEG_OPAQUE_AT] = segOpaqueHeadAt;
      if (segOpaqueTargetAt >= 0) words[SEG_OPAQUE_TARGET] = segOpaqueTargetAt;
      if (segOpaquePayloadInline) words[SEG_OPAQUE_PAYLOAD] = 1;
      segments.push({
        op: nextOp,
        text,
        words,
        writeTargets,
        readTargets,
        dynamic: segDynamic,
        opaque: segOpaque,
        opaqueTexts: segOpaqueTexts
      });
    }
    words = [];
    writeTargets = [];
    readTargets = [];
    segText = "";
    segEndsWithSpace = true;
    segLastIsQuote = false;
    segDynamic = false;
    segOpaque = null;
    segOpaqueTexts = [];
    segOpaqueHeadAt = -1;
    segOpaqueTargetCand = -1;
    segOpaqueTargetAt = -1;
    opaqueTargetSwallow = false;
    segOpaquePayloadInline = false;
    pending = void 0;
    nextOp = "start";
    return hasContent;
  };
  const markOpaque = (reason) => {
    if (segOpaque === null) segOpaque = reason;
  };
  const noteOpaqueHead = () => {
    if (segOpaqueHeadAt < 0 && pending === void 0) segOpaqueHeadAt = segText.length;
  };
  const noteOpaqueText = (raw) => {
    if (!raw) return;
    const s = String(raw);
    segOpaqueTexts.push(s);
    if (!segOpaquePayloadInline && pending !== void 0) {
      const inner = stripOpaqueDelimiters(s);
      if (inner) {
        for (const parts of splitQuotedTokens(inner)) {
          if (parts.length === 0) continue;
          const rawHead = String(parts[0]).replace(/^["']|["']$/g, "");
          const head = headCommandNameOf(parts) || commandNameOf(rawHead);
          if (head && nestedInlineProgram(head, parts)) {
            segOpaquePayloadInline = true;
            break;
          }
        }
      }
    }
  };
  const noteOpaqueTarget = (isWord) => {
    if (pending === void 0 || started) return;
    if (!isWord) redirectOpaqueTarget = "not-word";
    else if (redirectOpaqueTarget === "none") redirectOpaqueTarget = "word";
    if (segOpaqueTargetCand < 0) segOpaqueTargetCand = segText.length;
    opaqueTargetSwallow = true;
  };
  const braceIsCommandGroup = (content) => {
    let quote2;
    let last = -1;
    for (let i = 0; i < content.length; i += 1) {
      const c = content[i];
      if (quote2 === "single") {
        if (c === "'") quote2 = void 0;
        continue;
      }
      if (quote2 === "double") {
        if (c === "\\") {
          i += 1;
          continue;
        }
        if (c === '"') quote2 = void 0;
        continue;
      }
      if (c === "\\") {
        i += 1;
        continue;
      }
      if (c === "'") {
        quote2 = "single";
        continue;
      }
      if (c === '"') {
        quote2 = "double";
        continue;
      }
      if (c === ";" || c === "\n" || c === "\r") last = i;
    }
    if (last < 0) return false;
    return /^[\s]*$/.test(content.slice(last + 1));
  };
  const OPERATOR_RUN = "<>&|";
  const OPERATOR_TOKENS = ["<<<", "&>>", "&&", "||", "<<", ">>", "<&", ">&", "<>", ">|", "&>", "|&", ">", "<", "&", "|"];
  const parenIsProcessSub = (text, i) => {
    if (text[i - 1] !== ">" && text[i - 1] !== "<") return false;
    let start = i - 1;
    while (start > 0 && OPERATOR_RUN.includes(text[start - 1])) start -= 1;
    let p = start;
    let bare = false;
    while (p < i) {
      let hit = null;
      for (const op of OPERATOR_TOKENS) {
        if (text.startsWith(op, p)) {
          hit = op;
          break;
        }
      }
      if (hit === null) {
        p += 1;
        bare = false;
        continue;
      }
      p += hit.length;
      bare = hit === ">" || hit === "<";
    }
    return p === i && bare;
  };
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quote === "single") {
      pushText(char);
      if (char === "'") {
        quote = void 0;
        continue;
      }
      addWord(char);
      continue;
    }
    if (quote === "double") {
      if (sh === "bash" && char === "\\") {
        const next = input[index + 1];
        if (next === void 0) return { ok: false, reason: "the command line ends inside an escape" };
        if ('\\"$`\n'.includes(next)) {
          pushText(char + next);
          addWord(next);
          index += 1;
          continue;
        }
        pushText(char);
        addWord(char);
        continue;
      }
      if (sh === "pwsh" && char === "`") {
        const esc = readPwshEscape(input, index, true);
        if (esc === null) return { ok: false, reason: "the command line ends inside an escape" };
        if (esc.continuation) {
          pushText(esc.raw);
          index += esc.raw.length - 1;
          continue;
        }
        pushText(esc.raw);
        addWord(esc.value);
        index += esc.raw.length - 1;
        continue;
      }
      if (sh === "bash" && char === "`") {
        const end = input.indexOf("`", index + 1);
        if (end < 0) return { ok: false, reason: "the command line ends inside an unbalanced quote" };
        markOpaque("command substitution cannot be read statically");
        noteOpaqueHead();
        const raw = input.slice(index, end + 1);
        noteOpaqueText(raw);
        pushText(raw);
        addWord(raw);
        index = end;
        continue;
      }
      if (char === '"') {
        pushText(char);
        quote = void 0;
        continue;
      }
      if (char === "$") {
        const expansion = readExpansion(input, index, sh);
        if (expansion === void 0) {
          const end = skipBalanced(input, index + 1, "(", ")");
          if (end < 0) return { ok: false, reason: "the command line ends inside an unbalanced quote" };
          markOpaque("command substitution cannot be read statically");
          noteOpaqueHead();
          const sub = input.slice(index, end + 1);
          noteOpaqueText(sub);
          pushText(sub);
          index = end;
          continue;
        }
        pushText(expansion);
        addWord(expansion);
        segDynamic = true;
        dynamic = true;
        index += expansion.length - 1;
        continue;
      }
      pushText(char);
      addWord(char);
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") continue;
      if (pending !== void 0 && !started) {
        pushSpace();
        continue;
      }
      flushSegment();
      nextOp = "newline";
      continue;
    }
    if (/\s/.test(char)) {
      flushWord();
      pushSpace();
      continue;
    }
    if (sh === "pwsh" && char === ",") {
      flushWord();
      pushText(char);
      continue;
    }
    if (char === "'") {
      pushText(char);
      quote = "single";
      if (!started) tokenTyped = true;
      started = true;
      continue;
    }
    if (char === '"') {
      pushText(char);
      quote = "double";
      if (!started) tokenTyped = true;
      started = true;
      continue;
    }
    if (sh === "bash" && char === "\\") {
      const next = input[index + 1];
      if (next === void 0) return { ok: false, reason: "the command line ends inside an escape" };
      index += 1;
      if (next === "\n") continue;
      pushText("\\" + next);
      addWord(next);
      started = true;
      continue;
    }
    if (sh === "pwsh" && char === "`") {
      const boundary = pwshEscapeBoundaryAt(wordShape, tokenTyped, segLastIsQuote, lastGroupClose, index);
      const esc = readPwshEscape(input, index, false, boundary, wordShape);
      if (esc === null) return { ok: false, reason: "the command line ends inside an escape" };
      if (esc.continuation) {
        if (boundary.level === "segment") {
          flushSegment();
          nextOp = "newline";
        } else {
          pushText(esc.raw);
          if (boundary.level === "word") flushWord();
        }
        index += esc.raw.length - 1;
        continue;
      }
      pushText(esc.raw);
      addWord(esc.value);
      started = true;
      index += esc.raw.length - 1;
      continue;
    }
    if (sh === "bash" && char === "`") {
      const end = input.indexOf("`", index + 1);
      if (end < 0) return { ok: false, reason: "the command line ends inside an unbalanced quote" };
      markOpaque("command substitution cannot be read statically");
      noteOpaqueHead();
      const raw = input.slice(index, end + 1);
      noteOpaqueText(raw);
      pushText(raw);
      addWord(raw);
      started = true;
      index = end;
      continue;
    }
    if (char === "$") {
      const expansion = readExpansion(input, index, sh);
      if (expansion === void 0) {
        const end = skipBalanced(input, index + 1, "(", ")");
        if (end < 0) return { ok: false, reason: "the command line ends inside an unbalanced quote" };
        markOpaque("command substitution cannot be read statically");
        noteOpaqueHead();
        noteOpaqueTarget(true);
        const sub = input.slice(index, end + 1);
        noteOpaqueText(sub);
        pushText(sub);
        index = end;
        continue;
      }
      pushText(expansion);
      addWord(expansion);
      if (!started) tokenTyped = true;
      started = true;
      segDynamic = true;
      dynamic = true;
      index += expansion.length - 1;
      continue;
    }
    if (sh === "pwsh" && char === "%") {
      const m = matchAt(CMD_VARIABLE, input, index);
      if (m !== void 0) {
        pushText(m);
        addWord(m);
        if (!started) tokenTyped = true;
        started = true;
        segDynamic = true;
        dynamic = true;
        index += m.length - 1;
        continue;
      }
    }
    if (char === "#" && !started) {
      while (index + 1 < input.length && input[index + 1] !== "\n") index += 1;
      continue;
    }
    if (char === "&") {
      if (input[index + 1] === "&") {
        flushSegment();
        nextOp = "&&";
        index += 1;
        continue;
      }
      if (input[index + 1] === ">") {
        flushWord();
        pushText(input[index + 2] === ">" ? "&>>" : "&>");
        pending = "write";
        redirectOpaqueTarget = "none";
        index += input[index + 2] === ">" ? 2 : 1;
        continue;
      }
      const ampNoTarget = pending !== void 0 && !started && redirectOpaqueTarget !== "word";
      ampTargetMissing = ampTargetMissing || ampNoTarget;
      ampAfterContent = flushSegment() && !ampNoTarget;
      nextOp = "&";
      continue;
    }
    if (char === "|") {
      const isOr = input[index + 1] === "|";
      const isPipeErr = !isOr && input[index + 1] === "&";
      flushSegment();
      nextOp = isOr ? "||" : "|";
      if (isOr || isPipeErr) index += 1;
      continue;
    }
    if (char === ";") {
      flushSegment();
      nextOp = ";";
      continue;
    }
    if (char === ">" || char === "<") {
      if (input.startsWith("<<", index)) {
        return { ok: false, reason: "here-document input cannot be read statically" };
      }
      if (started && !dynamic && /^[0-9]+$/.test(wordText)) {
        resetWord();
        started = false;
        tokenTyped = false;
      } else {
        flushWord();
      }
      const dup = matchAt(DESCRIPTOR_DUPLICATION, input, index);
      if (dup !== void 0) {
        pushText(dup);
        index += dup.length - 1;
        continue;
      }
      const op = matchAt(REDIRECT_OPERATOR, input, index);
      pushText(op);
      pending = char === ">" ? "write" : "read";
      redirectOpaqueTarget = "none";
      if (opaqueTargetSwallow) {
        opaqueTargetSwallow = false;
        segOpaqueTargetCand = -1;
      }
      index += op.length - 1;
      continue;
    }
    if (char === "{" && input[index + 1] === "}" && !started && (input[index + 2] === void 0 || /\s/.test(input[index + 2]))) {
      pushText("{}");
      resetWord();
      addWord("{}");
      started = true;
      index += 1;
      continue;
    }
    if (char === "(" || char === "{") {
      const close = char === "(" ? ")" : "}";
      const end = skipBalanced(input, index, char, close);
      if (end < 0) return { ok: false, reason: "the command line ends inside an unbalanced group" };
      markOpaque("shell grouping or brace expansion cannot be read statically");
      noteOpaqueHead();
      noteOpaqueText(input.slice(index, end + 1));
      noteOpaqueTarget(char === "{" ? !braceIsCommandGroup(input.slice(index + 1, end)) : parenIsProcessSub(input, index));
      if (!started) tokenTyped = true;
      pushText(input.slice(index, end + 1));
      lastGroupClose = end;
      index = end;
      continue;
    }
    if (char === ")" || char === "}") {
      markOpaque("shell grouping or brace expansion cannot be read statically");
      noteOpaqueHead();
      noteOpaqueTarget(char === "}");
      pushText(char);
      lastGroupClose = index;
      continue;
    }
    pushText(char);
    addWord(char);
    started = true;
  }
  if (quote !== void 0) return { ok: false, reason: "the command line ends inside an unbalanced quote" };
  if (pending !== void 0 && !started) return { ok: false, reason: "a redirection has no target" };
  const ampOk = nextOp === "&" && sh === "bash" && ampAfterContent;
  if (ampTargetMissing) return { ok: false, reason: "a redirection has no target" };
  if (nextOp !== "start" && nextOp !== ";" && nextOp !== "newline" && !ampOk && !segHasContent()) {
    return { ok: false, reason: "the command line ends with a dangling operator" };
  }
  flushSegment();
  if (segments.length === 0) return { ok: false, reason: EMPTY_COMMAND_REASON };
  return { ok: true, segments };
}
var WIN_SYSTEM_ROOT_RE = /^(?:[a-z]:)?[\\/]+(?:windows|winnt|program files(?: \(x86\))?|programdata|system32|syswow64|applications|recovery|perflogs|\$recycle\.bin)(?:[\\/]|$)/i;
var WIN_SYSTEM_BARE_RE = /^(?:windows|winnt|program files(?: \(x86\))?|programdata|system32|syswow64|applications|recovery|perflogs|\$recycle\.bin)(?:[\\/]|$)/i;
var POSIX_SYSTEM_ROOT_RE = /^\/(?:etc|usr|bin|sbin|lib|lib64|lib32|boot|dev|proc|sys|var|opt|root|srv|mnt|media|run|private)(?:[\\/]|$)/i;
var USER_ROOT_RE = /^(?:[a-z]:)?[\\/]+(?:users|documents and settings)(?:[\\/][^\\/]+)?[\\/]?$/i;
function isSystemDir(p, platform) {
  const bare = p.replace(/^[a-z]:/i, "").replace(/^\/+/, "");
  if (platform === "win32") return WIN_SYSTEM_ROOT_RE.test(p) || WIN_SYSTEM_BARE_RE.test(bare) || USER_ROOT_RE.test(p);
  if (platform === "posix") return POSIX_SYSTEM_ROOT_RE.test(p);
  return WIN_SYSTEM_ROOT_RE.test(p) || WIN_SYSTEM_BARE_RE.test(bare) || POSIX_SYSTEM_ROOT_RE.test(p) || USER_ROOT_RE.test(p);
}
function headCommandNameOf(words, headEndHint) {
  const w = Array.isArray(words) ? words : [];
  let headEnd = 0;
  if (typeof headEndHint === "number") headEnd = headEndHint;
  else {
    try {
      headEnd = commandHeadEnd(w);
    } catch (e) {
      headEnd = 0;
    }
  }
  if (headEnd > 0) {
    const name = commandNameOf(w[headEnd - 1]);
    if (!STATEMENT_KEYWORDS[name] && PRIV_PREFIXES[name] !== 1 && WRAPPERS[name] !== 1 && !LEAD_ASSIGN.test(String(w[headEnd - 1]))) return name;
    headEnd -= 1;
  }
  let start = headEnd;
  for (let guard = 0; guard <= w.length && start < w.length; guard += 1) {
    if (/\s/.test(String(w[start]))) break;
    const head = commandNameOf(w[start]);
    if (!head) break;
    if (STATEMENT_KEYWORDS[head]) {
      let nx = start + 1;
      try {
        const s = skipPrefixArgs(w, start + 1, head);
        if (s > nx) nx = s;
      } catch (e) {
      }
      let found = -1;
      for (let j = nx > start ? nx : start + 1; j < w.length; j += 1) {
        const t = commandNameOf(w[j]);
        if (!t || BAD_LABEL_CHARS.test(t)) continue;
        found = j;
        break;
      }
      if (found < 0) {
        start = w.length;
        break;
      }
      start = found;
      continue;
    }
    if (LEAD_ASSIGN.test(String(w[start]))) {
      start += 1;
      continue;
    }
    if (WRAPPERS[head] !== 1 && PRIV_PREFIXES[head] !== 1) break;
    let next = start + 1;
    try {
      const nx = skipPrefixArgs(w, start + 1, head);
      if (nx > next) next = nx;
    } catch (e) {
    }
    if (next <= start) break;
    if (next < w.length) {
      try {
        next = privOperandSkip(w, head, start + 1, next);
      } catch (e) {
      }
    }
    start = next;
  }
  if (start > 0 && start < w.length) {
    const rawStart = String(w[start]);
    const startName = commandNameOf(rawStart);
    if (!/\s/.test(rawStart) && PRIV_PREFIXES[startName] !== 1 && WRAPPERS[startName] !== 1 && isDestructiveLabel(startName)) return startName;
    let tailEnd = 0;
    try {
      tailEnd = commandHeadEnd(w.slice(start));
    } catch (e) {
      tailEnd = 0;
    }
    if (tailEnd > 0) {
      const tailName = commandNameOf(w[start + tailEnd - 1]);
      if (!STATEMENT_KEYWORDS[tailName]) return tailName;
    }
    const first = commandNameOf(w[start]);
    if (first && !STATEMENT_KEYWORDS[first] && !BAD_LABEL_CHARS.test(first) && PRIV_PREFIXES[first] !== 1 && WRAPPERS[first] !== 1) return first;
  }
  try {
    const u = unwrapWords(w);
    if (u && !u.opaque && u.words.length) {
      const first = commandNameOf(u.words[0]);
      if (first && !BAD_LABEL_CHARS.test(first) && !STATEMENT_KEYWORDS[first] && !ROUTER_CMDS[first]) return first;
    }
  } catch (e) {
  }
  try {
    const label = segmentLabel(w);
    if (label) return String(label).split(/\s+/)[0];
  } catch (e) {
  }
  return w.length ? commandNameOf(w[0]) : "";
}
var WIN_SLASH_SWITCH_CMDS = dict({
  rmdir: 1,
  rd: 1,
  del: 1,
  erase: 1,
  format: 1,
  diskpart: 1,
  fdisk: 1,
  icacls: 1,
  takeown: 1,
  runas: 1
});
var TIER_ORDER = [
  "wide",
  "unknown",
  "outside",
  "inside",
  // 半径档
  "proc",
  "power",
  "priv",
  "reg"
  // 组档（固定次序）
];
var TIER_RANK = (() => {
  const m = /* @__PURE__ */ Object.create(null);
  for (let i = 0; i < TIER_ORDER.length; i += 1) m[TIER_ORDER[i]] = i;
  return m;
})();
var MAY_ESCAPE_RE = /[\\/:~$*?]|^\./;
function mayNeedBlastCheck(token, platform) {
  if (MAY_ESCAPE_RE.test(token)) return true;
  if (CMD_VARIABLE_RE.test(token)) return true;
  if (platform === "posix") return false;
  if (platform !== "win32") {
    return WIN_SYSTEM_BARE_RE.test(token.replace(/^[a-z]:/i, "").replace(/^\/+/, "")) || POSIX_SYSTEM_ROOT_RE.test(token.replace(/\\/g, "/"));
  }
  return isSystemDir(token.replace(/\\/g, "/"), "win32");
}
function mayYieldRadiusTier(token, platform) {
  if (token.indexOf(" ") !== -1) return true;
  const eq = token.indexOf("=");
  if (eq > 0 && LEAD_ASSIGN.test(token)) {
    const rhs = token.slice(eq + 1);
    return !!rhs && mayNeedBlastCheck(rhs, platform);
  }
  return mayNeedBlastCheck(token, platform);
}
function stripOpaqueDelimiters(raw) {
  const s = String(raw).trim();
  if (s.length < 2) return "";
  const first = s.charAt(0);
  const last = s.charAt(s.length - 1);
  if (first === "$" && s.charAt(1) === "(" && last === ")") return s.slice(2, -1).trim();
  if ((first === "(" || first === "{") && last === (first === "(" ? ")" : "}")) return s.slice(1, -1).trim();
  if (first === "`" && last === "`" && s.length > 1) return s.slice(1, -1).trim();
  return "";
}
function nestedInlineProgram(label, words) {
  const base = String(label || "").split(" ")[0];
  if (!base) return false;
  if (NESTED_EVAL[base]) return true;
  const w = Array.isArray(words) ? words : [];
  if (NESTED_INTERPRETERS[base]) {
    for (let j = 1; j < w.length; j += 1) {
      const t = String(w[j]);
      if (INLINE_PROGRAM_FLAG.test(t)) return true;
      if (base === "node" && /^-p(?:e)?$/.test(t)) return true;
      if (base === "php" && t === "-r") return true;
      if (base === "deno" && t === "eval") return true;
    }
    return false;
  }
  if (NESTED_SHELLS[base]) {
    for (let j = 1; j < w.length; j += 1) {
      const t = String(w[j]);
      if (base === "cmd") {
        if (/^[/-][ck]$/i.test(t)) return true;
        continue;
      }
      if (base === "powershell" || base === "pwsh") {
        const lower = t.toLowerCase();
        if (lower === "/c" || lower === "-c") return true;
        if (lower.startsWith("-") && lower.length >= 3 && ("command".startsWith(lower.slice(1)) || "encodedcommand".startsWith(lower.slice(1)))) return true;
        continue;
      }
      if (t === "--command" || INLINE_PROGRAM_FLAG.test(t)) return true;
    }
    return false;
  }
  return false;
}
export {
  decomposeCommand,
  isDestructiveSegment
};
