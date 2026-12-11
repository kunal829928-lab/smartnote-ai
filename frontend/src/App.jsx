import { useEffect, useState } from 'react'

const HISTORY_KEY = 'smartnote-analysis-history'
const MAX_NOTE_LENGTH = 10_000

function readSavedHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function makeLocalAnalysis(notes) {
  const sentences = notes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)

  const title = (sentences[0] || 'Untitled notes').replace(/[.!?]+$/, '').slice(0, 64)
  const summary = sentences.slice(0, 3).join(' ')
  const keyPoints = sentences.slice(0, 5)

  return {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    title,
    summary: summary || notes,
    key_points: keyPoints,
    quiz_questions: [],
    notes,
    is_demo: true,
  }
}

function formatDate(dateString) {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function App() {
  const [page, setPage] = useState('analysis')
  const [notes, setNotes] = useState('')
  const [history, setHistory] = useState(readSavedHistory)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  }, [history])

  async function handleAnalyze(event) {
    event.preventDefault()
    const cleanNotes = notes.trim()

    if (!cleanNotes) {
      setError('Add your notes before selecting Analyse.')
      setResult(null)
      return
    }

    setError('')
    setIsLoading(true)

    try {
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '')
      let analysis

      if (apiBaseUrl) {
        const response = await fetch(`${apiBaseUrl}/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: cleanNotes }),
        })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.error || 'The analysis could not be completed.')
        }

        analysis = { ...data, notes: cleanNotes, is_demo: false }
      } else {
        analysis = makeLocalAnalysis(cleanNotes)
      }

      setResult(analysis)
      setHistory((currentHistory) => [analysis, ...currentHistory].slice(0, 10))
    } catch (requestError) {
      setError(requestError.message || 'Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  function openSavedAnalysis(item) {
    setResult(item)
    setNotes(item.notes || '')
    setError('')
    setPage('analysis')
  }

  function deleteSavedAnalysis(id) {
    setHistory((currentHistory) => currentHistory.filter((item) => item.id !== id))
    if (result?.id === id) setResult(null)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#new-analysis" onClick={() => setPage('analysis')}>
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>SmartNote</span>
        </a>

        <p className="nav-heading">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={`nav-item ${page === 'analysis' ? 'is-active' : ''}`}
            onClick={() => setPage('analysis')}
          >
            <span className="nav-symbol" aria-hidden="true">＋</span>
            New Analysis
          </button>
          <button
            className={`nav-item ${page === 'history' ? 'is-active' : ''}`}
            onClick={() => setPage('history')}
          >
            <span className="nav-symbol history-symbol" aria-hidden="true">◷</span>
            History
            <span className="nav-count">{history.length}</span>
          </button>
        </nav>

        <div className="sidebar-note">
          <span className="status-dot" />
          <p>History is saved in this browser.</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <span>SmartNote AI</span>
          <span className="demo-label">Frontend prototype</span>
        </header>

        {page === 'analysis' ? (
          <section className="page-content" id="new-analysis">
            <div className="page-heading">
              <p className="eyebrow">WORKSPACE / ANALYSIS</p>
              <h1>New Analysis</h1>
              <p className="page-description">Paste your notes to get a short summary and key points.</p>
            </div>

            <form className="analysis-form" onSubmit={handleAnalyze}>
              <label htmlFor="notes-input">Your notes</label>
              <textarea
                id="notes-input"
                value={notes}
                maxLength={MAX_NOTE_LENGTH}
                onChange={(event) => {
                  setNotes(event.target.value)
                  if (error) setError('')
                }}
                placeholder="Paste lecture notes or study material here..."
                rows={10}
              />
              <div className="form-footer">
                <span className="character-count">{notes.length.toLocaleString()} / {MAX_NOTE_LENGTH.toLocaleString()}</span>
                <button className="primary-button" type="submit" disabled={isLoading}>
                  {isLoading ? 'Analysing…' : 'Analyse'}
                  {!isLoading && <span aria-hidden="true"> →</span>}
                </button>
              </div>
            </form>

            {error && <p className="error-message" role="alert">{error}</p>}

            {result && (
              <article className="result-card" aria-live="polite">
                <div className="result-heading">
                  <div>
                    <p className="eyebrow">ANALYSIS RESULT</p>
                    <h2>{result.title}</h2>
                    <p className="result-date">{formatDate(result.created_at)}</p>
                  </div>
                  <span className="result-type">{result.is_demo ? 'Local demo' : 'AI analysis'}</span>
                </div>

                <section className="result-section">
                  <h3>Summary</h3>
                  <p>{result.summary}</p>
                </section>

                {result.key_points?.length > 0 && (
                  <section className="result-section">
                    <h3>Key points</h3>
                    <ul className="key-points">
                      {result.key_points.map((point, index) => <li key={`${index}-${point}`}>{point}</li>)}
                    </ul>
                  </section>
                )}

                {result.quiz_questions?.length > 0 && (
                  <section className="result-section">
                    <h3>Review questions</h3>
                    {result.quiz_questions.map((question, index) => (
                      <div className="review-question" key={`${index}-${question.question}`}>
                        <p>{question.question}</p>
                        <ol type="A">
                          {question.options?.map((option) => <li key={option}>{option}</li>)}
                        </ol>
                      </div>
                    ))}
                  </section>
                )}

                {result.is_demo && (
                  <p className="demo-notice">
                    This local demo picks key sentences from your notes. Connect the team API to generate AI results.
                  </p>
                )}
              </article>
            )}
          </section>
        ) : (
          <section className="page-content" id="saved-history">
            <div className="page-heading">
              <p className="eyebrow">WORKSPACE / SAVED RESULTS</p>
              <h1>History</h1>
              <p className="page-description">Open a past analysis or remove one you no longer need.</p>
            </div>

            {history.length === 0 ? (
              <div className="empty-state">
                <h2>Nothing saved yet</h2>
                <p>Your analyses will appear here after you select Analyse.</p>
                <button className="text-button" onClick={() => setPage('analysis')}>Start a new analysis →</button>
              </div>
            ) : (
              <div className="history-list">
                {history.map((item) => (
                  <article className="history-row" key={item.id}>
                    <div className="history-copy">
                      <h2>{item.title}</h2>
                      <p>{formatDate(item.created_at)}</p>
                      <span>{item.summary}</span>
                    </div>
                    <div className="history-actions">
                      <button className="text-button" onClick={() => openSavedAnalysis(item)}>Open</button>
                      <button
                        className="delete-button"
                        onClick={() => deleteSavedAnalysis(item.id)}
                        aria-label={`Delete ${item.title}`}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default App
