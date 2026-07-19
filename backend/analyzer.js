/**
 * Static Analysis rules engine for Javascript and Python
 */

export function analyzeCode(filename, language, codeContent) {
  const issues = [];
  const lines = codeContent.split('\n');
  const normalizedLang = (language || '').toLowerCase();

  // General check: trailing whitespace, empty file, very long files
  if (!codeContent.trim()) {
    issues.push({
      line: 1,
      severity: 'warning',
      ruleId: 'empty-file',
      message: 'The file appears to be empty.'
    });
    return issues;
  }

  lines.forEach((lineText, index) => {
    const lineNum = index + 1;
    const trimmed = lineText.trim();

    // Skip empty lines or full comments
    if (!trimmed) return;

    // JavaScript / TypeScript rules
    if (normalizedLang === 'javascript' || normalizedLang === 'typescript') {
      // 1. var usage
      if (/\bvar\b/.test(trimmed) && !trimmed.startsWith('//') && !trimmed.startsWith('*') && !/['"`].*\bvar\b.*['"`]/.test(trimmed)) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          ruleId: 'no-var',
          message: 'Unexpected var statement. Use let or const instead.'
        });
      }

      // 2. console.log usage
      if (/console\.log\s*\(/.test(trimmed) && !trimmed.startsWith('//') && !trimmed.startsWith('*')) {
        issues.push({
          line: lineNum,
          severity: 'info',
          ruleId: 'no-console',
          message: 'Avoid leaving console.log statements in production code.'
        });
      }

      // 3. eval usage
      if (/\beval\s*\(/.test(trimmed) && !trimmed.startsWith('//') && !trimmed.startsWith('*')) {
        issues.push({
          line: lineNum,
          severity: 'critical',
          ruleId: 'no-eval',
          message: 'Direct use of eval() is a severe security vulnerability and performance bottleneck.'
        });
      }

      // 4. Loose equality
      if (/\s(==|!=)\s/.test(trimmed) && !trimmed.startsWith('//') && !trimmed.startsWith('*') && !/===|!==/.test(trimmed)) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          ruleId: 'eqeqeq',
          message: `Expected '===' or '!==' and instead saw '${trimmed.includes('==') ? '==' : '!='}'.`
        });
      }

      // 5. Empty catch block
      if (/catch\s*\(.*\)\s*\{\s*\}/.test(trimmed) || (trimmed === 'catch' && lines[index+1] && lines[index+1].trim() === '{}')) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          ruleId: 'empty-catch',
          message: 'Empty catch block can silent-fail errors, making debugging difficult.'
        });
      }

      // 6. Missing semicolon (Simple check: line ends with word/number/paren/bracket and has no semicolon)
      if (
        !trimmed.endsWith(';') && 
        !trimmed.endsWith('{') && 
        !trimmed.endsWith('}') && 
        !trimmed.endsWith(',') && 
        !trimmed.endsWith('[') && 
        !trimmed.endsWith('(') && 
        !trimmed.endsWith(':') && 
        !trimmed.endsWith('?') && 
        !trimmed.startsWith('//') && 
        !trimmed.startsWith('*') && 
        /^[a-zA-Z0-9_'"\)\}\]]+$/.test(trimmed.slice(-1))
      ) {
        issues.push({
          line: lineNum,
          severity: 'info',
          ruleId: 'semi',
          message: 'Missing semicolon at the end of the statement.'
        });
      }
    }

    // Python rules
    if (normalizedLang === 'python') {
      // 1. print statement
      if (/\bprint\s*\(/.test(trimmed) && !trimmed.startsWith('#')) {
        issues.push({
          line: lineNum,
          severity: 'info',
          ruleId: 'no-print',
          message: 'Avoid leaving print statements in production code. Use loggers instead.'
        });
      }

      // 2. eval/exec usage
      if (/\b(eval|exec)\s*\(/.test(trimmed) && !trimmed.startsWith('#')) {
        issues.push({
          line: lineNum,
          severity: 'critical',
          ruleId: 'no-eval-python',
          message: 'Use of eval() or exec() is highly discouraged due to security risks.'
        });
      }

      // 3. Broad exception
      if (/except\s*:/.test(trimmed) && !trimmed.startsWith('#')) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          ruleId: 'broad-except',
          message: 'Do not use bare except: clause. Catch specific exceptions instead.'
        });
      }

      // 4. naming conventions (functions should be snake_case)
      const defMatch = trimmed.match(/def\s+([a-zA-Z0-9_]+)\s*\(/);
      if (defMatch) {
        const funcName = defMatch[1];
        if (/[A-Z]/.test(funcName) && !funcName.startsWith('_')) {
          issues.push({
            line: lineNum,
            severity: 'warning',
            ruleId: 'invalid-name',
            message: `Function name '${funcName}' is not in snake_case format.`
          });
        }
      }

      // 5. Missing docstring in functions (check if line after is a triple quote)
      if (trimmed.startsWith('def ')) {
        let hasDocstring = false;
        let scanIdx = index + 1;
        while (scanIdx < lines.length && scanIdx < index + 4) {
          const nextTrimmed = lines[scanIdx].trim();
          if (nextTrimmed.startsWith('"""') || nextTrimmed.startsWith("'''")) {
            hasDocstring = true;
            break;
          }
          if (nextTrimmed && !nextTrimmed.startsWith('#')) {
            break; // hit actual code
          }
          scanIdx++;
        }
        if (!hasDocstring) {
          issues.push({
            line: lineNum,
            severity: 'info',
            ruleId: 'missing-docstring',
            message: 'Function is missing a docstring/documentation.'
          });
        }
      }

      // 6. Line too long (PEP8 limit 79)
      if (lineText.length > 79) {
        issues.push({
          line: lineNum,
          severity: 'info',
          ruleId: 'line-too-long',
          message: `Line too long (${lineText.length} characters). Keep lines under 79 characters.`
        });
      }
    }
  });

  return issues;
}
