import React, { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:5000/api';

const CODE_TEMPLATES = {
  javascript: `// Demo Javascript Code Review
var userData = { name: "Alice", age: 28 };

function checkAge(user) {
  console.log("Checking age for:", user.name)
  
  if (user.age == '28') {
    eval("var result = 'Access Granted';");
    return result;
  }
  
  try {
    // Nested check
    for (var i = 0; i < 5; i++) {
      for (var j = 0; j < 5; j++) {
        // empty loop
      }
    }
  } catch(e) {
    // Silent catch
  }
  
  return 'Access Denied'
}`,
  python: `# Demo Python Code Review
import os

def checkPermissions(user_role):
    print("Checking permissions for " + user_role)
    
    # eval safety issue
    eval("print('Warning: running dynamic command')")
    
    if user_role == "admin":
        return True
    else:
        return False

def calculate_total(prices):
    try:
        total = 0
        for price in prices:
            total += price
        return total
    except:
        # broad exception catch
        pass
`
};

function App() {
  const [history, setHistory] = useState([]);
  const [selectedReview, setSelectedReview] = useState(null);
  const [activeTab, setActiveTab] = useState('static');
  
  // Editor state
  const [filename, setFilename] = useState('index.js');
  const [language, setLanguage] = useState('javascript');
  const [codeContent, setCodeContent] = useState(CODE_TEMPLATES.javascript);
  
  // Loading & UI States
  const [isLoading, setIsLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch History on load
  useEffect(() => {
    fetchHistory();
  }, []);

  // Update editor template when language changes
  const handleLanguageChange = (lang) => {
    setLanguage(lang);
    setFilename(lang === 'javascript' ? 'index.js' : 'main.py');
    setCodeContent(CODE_TEMPLATES[lang] || '');
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/history`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  };

  const getCodeHealthScore = () => {
    if (!selectedReview) return 100;
    const staticIssuesCount = selectedReview.staticAnalysis?.length || 0;
    const criticalBugsCount = (selectedReview.aiAnalysis?.bugs || []).filter(b => b.severity === 'critical').length;
    const warningBugsCount = (selectedReview.aiAnalysis?.bugs || []).filter(b => b.severity === 'warning').length;
    const complexityScore = selectedReview.aiAnalysis?.complexity?.score || 0;

    let score = 100 - (criticalBugsCount * 15) - (warningBugsCount * 5) - (staticIssuesCount * 3) - (complexityScore * 2);
    return Math.max(0, Math.min(100, score));
  };

  const exportMarkdownReport = () => {
    if (!selectedReview) return;
    
    const staticIssues = selectedReview.staticAnalysis || [];
    const aiBugs = selectedReview.aiAnalysis?.bugs || [];
    const smells = selectedReview.aiAnalysis?.codeSmells || [];
    
    let report = `# Code Review Report: ${selectedReview.filename}\n`;
    report += `**Language**: ${selectedReview.language}\n`;
    report += `**Date**: ${new Date(selectedReview.createdAt).toLocaleString()}\n\n`;
    
    report += `## Health Summary\n`;
    report += `- **Code Health Score**: ${getCodeHealthScore()}/100\n`;
    report += `- **Critical Issues**: ${counts.critical}\n`;
    report += `- **Warnings**: ${counts.warning}\n`;
    report += `- **Info Diagnostics**: ${counts.info}\n`;
    report += `- **Complexity Score**: ${selectedReview.aiAnalysis?.complexity?.score || 'N/A'}/10\n\n`;
    
    report += `## Code Explanation\n`;
    report += `${selectedReview.aiAnalysis?.explanation || 'N/A'}\n\n`;
    
    report += `## Static Analysis Linter Diagnostics\n`;
    if (staticIssues.length === 0) {
      report += `No static analysis issues found.\n\n`;
    } else {
      report += `| Line | Severity | Rule ID | Message |\n`;
      report += `| --- | --- | --- | --- |\n`;
      staticIssues.forEach(issue => {
        report += `| ${issue.line} | ${issue.severity} | ${issue.ruleId} | ${issue.message} |\n`;
      });
      report += `\n`;
    }
    
    report += `## AI Detected Bugs\n`;
    if (aiBugs.length === 0) {
      report += `No bugs detected.\n\n`;
    } else {
      aiBugs.forEach(bug => {
        report += `- **Line ${bug.line} [${bug.severity}]**: ${bug.description}\n`;
        report += `  - *Suggestion*: ${bug.suggestion}\n`;
      });
      report += `\n`;
    }

    report += `## Code Smells & Naming Suggestions\n`;
    if (smells.length > 0) {
      report += `### Code Smells:\n`;
      smells.forEach(s => {
        report += `- ${s.description} (*${s.suggestion}*)\n`;
      });
    }
    const naming = selectedReview.aiAnalysis?.namingSuggestions || [];
    if (naming.length > 0) {
      report += `### Naming:\n`;
      naming.forEach(n => {
        report += `- Rename \`${n.originalName}\` to \`${n.suggestedName}\` because ${n.reason}\n`;
      });
    }
    
    const blob = new Blob([report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedReview.filename}_review_report.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const loadReviewDetail = async (id) => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/history/${id}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedReview(data);
        // Sync editor state with the history record
        setFilename(data.filename);
        setLanguage(data.language);
        setCodeContent(data.codeContent);
      } else {
        setErrorMsg('Failed to load review details.');
      }
    } catch (err) {
      setErrorMsg('Error connecting to backend.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!codeContent.trim()) {
      setErrorMsg('Please paste some code or upload a file first.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename,
          language,
          codeContent
        })
      });

      if (res.ok) {
        const data = await res.json();
        setSelectedReview(data);
        fetchHistory(); // refresh sidebar list
      } else {
        const errData = await res.json();
        setErrorMsg(errData.error || 'Failed to analyze code.');
      }
    } catch (err) {
      setErrorMsg('Error communicating with backend. Make sure the backend server is running.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteHistory = async (e, id) => {
    e.stopPropagation(); // prevent loading details
    if (!window.confirm('Are you sure you want to delete this review history?')) return;
    
    try {
      const res = await fetch(`${API_BASE}/history/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setHistory(history.filter(item => item.id !== id));
        if (selectedReview && selectedReview.id === id) {
          setSelectedReview(null);
        }
      }
    } catch (err) {
      console.error('Failed to delete history record:', err);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    readFile(file);
  };

  const readFile = (file) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      setCodeContent(evt.target.result);
      setFilename(file.name);
      // Auto-detect language
      const ext = file.name.split('.').pop().toLowerCase();
      if (ext === 'py') {
        setLanguage('python');
      } else if (ext === 'js' || ext === 'jsx' || ext === 'ts' || ext === 'tsx') {
        setLanguage('javascript');
      }
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      readFile(file);
    }
  };

  const handleNewAnalysis = () => {
    setSelectedReview(null);
    setErrorMsg('');
    handleLanguageChange(language); // reset to default template
  };

  // Severity counts
  const getSeverityCounts = () => {
    if (!selectedReview) return { critical: 0, warning: 0, info: 0 };
    
    const staticIssues = selectedReview.staticAnalysis || [];
    const aiBugs = (selectedReview.aiAnalysis && selectedReview.aiAnalysis.bugs) || [];
    
    let critical = 0;
    let warning = 0;
    let info = 0;

    staticIssues.concat(aiBugs).forEach(issue => {
      const sev = (issue.severity || '').toLowerCase();
      if (sev === 'critical') critical++;
      else if (sev === 'warning') warning++;
      else info++;
    });

    return { critical, warning, info };
  };

  const counts = getSeverityCounts();

  return (
    <div className="app-container">
      {/* Sidebar History */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">AI</div>
          <span className="brand-name">Review Assistant</span>
        </div>

        <button className="new-analysis-btn" style={{ marginBottom: '24px' }} onClick={handleNewAnalysis}>
          + New Analysis
        </button>

        <h3 className="sidebar-title">Analysis History</h3>
        <div className="history-list">
          {history.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '20px' }}>
              No history found
            </p>
          ) : (
            history.map((item) => (
              <div 
                key={item.id} 
                className={`history-item ${selectedReview && selectedReview.id === item.id ? 'active' : ''}`}
                onClick={() => loadReviewDetail(item.id)}
              >
                <div className="history-info">
                  <span className="history-file">{item.filename}</span>
                  <span className="history-meta">{item.language} &bull; {new Date(item.created_at).toLocaleDateString()}</span>
                </div>
                <button 
                  className="delete-btn" 
                  title="Delete record"
                  onClick={(e) => handleDeleteHistory(e, item.id)}
                >
                  &times;
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="main-content">
        <header className="top-header">
          <div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Automated Code Auditor</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
              Inspect logic, styling rules, and run Deep AI reviews in seconds.
            </p>
          </div>
        </header>

        {errorMsg && (
          <div className="glass-panel" style={{ padding: '12px 20px', borderLeft: '4px solid var(--critical)', color: 'var(--critical)', fontSize: '0.9rem' }}>
            {errorMsg}
          </div>
        )}

        <div className="editor-grid">
          {/* Left panel: Code Editor / Loader */}
          <section className="glass-panel editor-container">
            <div className="editor-header">
              <div className="editor-controls">
                <select 
                  className="input-field" 
                  value={language} 
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  disabled={isLoading}
                >
                  <option value="javascript">JavaScript / TypeScript</option>
                  <option value="python">Python</option>
                </select>

                <input 
                  type="text" 
                  className="input-field" 
                  value={filename} 
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="filename.js"
                  disabled={isLoading}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <label className="input-field" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>Upload File</span>
                  <input type="file" onChange={handleFileUpload} className="uploader-input" accept=".js,.jsx,.ts,.tsx,.py" />
                </label>
                
                <button className="primary-btn" onClick={handleAnalyze} disabled={isLoading}>
                  {isLoading ? <div className="spinner" /> : 'Run Review'}
                </button>
              </div>
            </div>

            {/* Drag and Drop Zone or Text Area */}
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              style={{ position: 'relative' }}
            >
              {isDragOver && (
                <div className="uploader-panel" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, background: 'rgba(10, 12, 22, 0.95)' }}>
                  <div className="uploader-icon">&darr;</div>
                  <p>Drop file here to upload</p>
                </div>
              )}
              
              <div className="code-textarea-wrapper">
                <textarea 
                  className="code-textarea"
                  value={codeContent}
                  onChange={(e) => setCodeContent(e.target.value)}
                  placeholder="// Paste your source code here..."
                  disabled={isLoading}
                />
              </div>
            </div>
          </section>

          {/* Right panel: Summary counts */}
          <section className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px' }}>
              Review Summary
            </h2>
            {selectedReview ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div className="stats-row">
                  <div className="stat-card" style={{ background: 'rgba(255, 74, 90, 0.05)', border: '1px solid rgba(255, 74, 90, 0.15)' }}>
                    <div className="stat-icon" style={{ background: 'var(--critical)', color: '#050510' }}>!</div>
                    <div className="stat-info">
                      <span className="stat-val" style={{ color: 'var(--critical)' }}>{counts.critical}</span>
                      <span className="stat-label">Critical</span>
                    </div>
                  </div>

                  <div className="stat-card" style={{ background: 'rgba(255, 183, 3, 0.05)', border: '1px solid rgba(255, 183, 3, 0.15)' }}>
                    <div className="stat-icon" style={{ background: 'var(--warning)', color: '#050510' }}>!</div>
                    <div className="stat-info">
                      <span className="stat-val" style={{ color: 'var(--warning)' }}>{counts.warning}</span>
                      <span className="stat-label">Warnings</span>
                    </div>
                  </div>

                  <div className="stat-card" style={{ background: 'rgba(58, 134, 255, 0.05)', border: '1px solid rgba(58, 134, 255, 0.15)' }}>
                    <div className="stat-icon" style={{ background: 'var(--info)', color: 'white' }}>i</div>
                    <div className="stat-info">
                      <span className="stat-val" style={{ color: 'var(--info)' }}>{counts.info}</span>
                      <span className="stat-label">Info</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--border-glass)', paddingTop: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Code Health Score:</span>
                    <span style={{ 
                      fontSize: '1.2rem', 
                      fontWeight: 800, 
                      color: getCodeHealthScore() > 80 ? 'var(--accent-cyan)' : getCodeHealthScore() > 50 ? 'var(--warning)' : 'var(--critical)' 
                    }}>
                      {getCodeHealthScore()}%
                    </span>
                  </div>
                  <div style={{ height: '6px', background: 'var(--border-glass)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ 
                      width: `${getCodeHealthScore()}%`, 
                      height: '100%', 
                      background: getCodeHealthScore() > 80 ? 'var(--accent-cyan-gradient)' : getCodeHealthScore() > 50 ? 'var(--warning)' : 'var(--critical)',
                      transition: 'width 0.5s ease-in-out'
                    }} />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Target File:</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', color: 'var(--accent-cyan)' }}>
                    {selectedReview.filename} ({selectedReview.language})
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Analyzed At:</span>
                  <span style={{ fontSize: '0.85rem' }}>
                    {new Date(selectedReview.createdAt).toLocaleString()}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                  <button 
                    className="primary-btn" 
                    style={{ padding: '8px 16px', fontSize: '0.8rem', width: '100%', background: 'var(--accent-purple-gradient)', color: 'white' }}
                    onClick={exportMarkdownReport}
                  >
                    Export Report (.md)
                  </button>
                </div>
              </div>
            ) : (
              <p className="info-text">Paste code and press "Run Review" to load static and AI insights.</p>
            )}
          </section>
        </div>

        {/* Dashboard Results (displayed when a review is loaded) */}
        {selectedReview && (
          <div className="results-container">
            {/* Tabs */}
            <div className="tabs-header">
              <button 
                className={`tab-btn ${activeTab === 'static' ? 'active' : ''}`}
                onClick={() => setActiveTab('static')}
              >
                Static Analysis ({selectedReview.staticAnalysis?.length || 0})
              </button>
              <button 
                className={`tab-btn ${activeTab === 'ai' ? 'active' : ''}`}
                onClick={() => setActiveTab('ai')}
              >
                AI Insights & Refactoring
              </button>
            </div>

            {/* Tab content */}
            {activeTab === 'static' ? (
              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', fontWeight: 700 }}>Static Linter Diagnostics</h3>
                {(!selectedReview.staticAnalysis || selectedReview.staticAnalysis.length === 0) ? (
                  <p className="info-text" style={{ color: 'var(--accent-cyan)' }}>&check; Standard checks passed. No static analysis issues found!</p>
                ) : (
                  <div className="issues-table-container">
                    <table className="issues-table">
                      <thead>
                        <tr>
                          <th>Line</th>
                          <th>Severity</th>
                          <th>Rule ID</th>
                          <th>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedReview.staticAnalysis.map((issue, index) => (
                          <tr key={index}>
                            <td>
                              <span className="line-badge">Line {issue.line}</span>
                            </td>
                            <td>
                              <span className={`severity-badge ${issue.severity}`}>
                                {issue.severity}
                              </span>
                            </td>
                            <td>
                              <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{issue.ruleId}</code>
                            </td>
                            <td>{issue.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <div className="ai-overview">
                {/* Left side: AI bugs, refactoring, explanation */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  
                  {/* High level Explanation */}
                  <div className="glass-panel ai-card">
                    <h3 className="ai-card-title">Code Explanation</h3>
                    <p className="ai-desc">{selectedReview.aiAnalysis?.explanation}</p>
                  </div>

                  {/* AI Bugs Detection */}
                  <div className="glass-panel ai-card">
                    <h3 className="ai-card-title">AI Bug Detection</h3>
                    {(!selectedReview.aiAnalysis?.bugs || selectedReview.aiAnalysis.bugs.length === 0) ? (
                      <p className="info-text">No bugs detected by AI model.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {selectedReview.aiAnalysis.bugs.map((bug, index) => (
                          <div key={index} className="refactor-item" style={{ borderLeft: `4px solid var(--${bug.severity === 'critical' ? 'critical' : 'warning'})` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span className="line-badge">Line {bug.line}</span>
                              <span className={`severity-badge ${bug.severity}`}>{bug.severity}</span>
                            </div>
                            <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{bug.description}</p>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                              <strong style={{ color: 'var(--accent-cyan)' }}>Suggestion:</strong> {bug.suggestion}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Refactoring suggestions */}
                  <div className="glass-panel ai-card">
                    <h3 className="ai-card-title">Refactoring Recommendations</h3>
                    {(!selectedReview.aiAnalysis?.refactoring || selectedReview.aiAnalysis.refactoring.length === 0) ? (
                      <p className="info-text">No refactoring recommendations.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {selectedReview.aiAnalysis.refactoring.map((ref, index) => (
                          <div key={index} className="refactor-item">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <h4 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--accent-purple)', margin: 0 }}>{ref.description}</h4>
                              <button 
                                className="primary-btn" 
                                style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '4px', height: '24px' }}
                                onClick={() => {
                                  setCodeContent(ref.after);
                                  alert('Optimized code applied to editor!');
                                }}
                              >
                                Apply Fix
                              </button>
                            </div>
                            <div className="diff-grid">
                              <div>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Before:</span>
                                <pre className="code-preview before">{ref.before}</pre>
                              </div>
                              <div>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Optimized:</span>
                                <pre className="code-preview after">{ref.after}</pre>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right side: Complexity, Code smells, naming suggestions, and documentation */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  
                  {/* Complexity */}
                  <div className="glass-panel complexity-box">
                    <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Cognitive Complexity</h3>
                    <div className="complexity-circle">
                      {selectedReview.aiAnalysis?.complexity?.score || 0}
                      <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '4px' }}>/ 10</span>
                    </div>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600 }}>{selectedReview.aiAnalysis?.complexity?.description}</p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{selectedReview.aiAnalysis?.complexity?.feedback}</p>
                  </div>

                  {/* Code smells */}
                  <div className="glass-panel ai-card">
                    <h3 className="ai-card-title">Code Smells</h3>
                    {(!selectedReview.aiAnalysis?.codeSmells || selectedReview.aiAnalysis.codeSmells.length === 0) ? (
                      <p className="info-text">No major code smells found.</p>
                    ) : (
                      <ul style={{ listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {selectedReview.aiAnalysis.codeSmells.map((smell, index) => (
                          <li key={index} style={{ fontSize: '0.85rem' }}>
                            <p style={{ fontWeight: 600, color: 'var(--warning)' }}>&bull; {smell.description}</p>
                            <p style={{ color: 'var(--text-secondary)', marginLeft: '12px', marginTop: '2px' }}>{smell.suggestion}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Naming Suggestions */}
                  <div className="glass-panel ai-card">
                    <h3 className="ai-card-title">Naming Recommendations</h3>
                    {(!selectedReview.aiAnalysis?.namingSuggestions || selectedReview.aiAnalysis.namingSuggestions.length === 0) ? (
                      <p className="info-text">Naming styles look clean.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {selectedReview.aiAnalysis.namingSuggestions.map((item, index) => (
                          <div key={index} style={{ fontSize: '0.85rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <span style={{ fontFamily: 'var(--font-mono)', textDecoration: 'line-through', color: 'var(--text-muted)' }}>{item.originalName}</span>
                              <span>&rarr;</span>
                              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', fontWeight: 600 }}>{item.suggestedName}</span>
                            </div>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '4px' }}>{item.reason}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Auto generated documentation */}
                  <div className="glass-panel ai-card">
                    <h3 className="ai-card-title">Auto-Generated Docs</h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Copy and paste this doc comment above your entry point:</p>
                    <pre style={{ background: '#0d0f1b', padding: '12px', borderRadius: '6px', fontFamily: 'var(--font-mono)', fontSize: '0.8rem', overflowX: 'auto', border: '1px solid var(--border-glass)', whiteSpace: 'pre' }}>
                      {selectedReview.aiAnalysis?.documentation || 'N/A'}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
