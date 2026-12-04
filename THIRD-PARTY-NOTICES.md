# Third-party notices

`src/core/vendor/permgate.mjs` contains the command lexer and destructive-segment detector from [@mrweicodes/dsh-permgate 2.3.1](https://github.com/MrWeiCodes/dsh-permgate). Distribution: MIT. The vendored file is an ESM tree-shaken subset of `shell-parse.js` (upstream SHA-256 `aabca14079360d4c18214c0416d767cf468bc944492bc48b5ce12a03981ca835`), exporting only `decomposeCommand` and `isDestructiveSegment`. No upstream policy defaults, runtime hook, or configuration loader is used. The guard independently limits input, syntax, executables, flags and filesystem targets; parser success is not authorization.

MIT License

Copyright (c) 2025 MrWeiCodes

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
