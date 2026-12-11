import { useEffect, useMemo, useState } from 'react'

const HISTORY_KEY = 'smartnote-analysis-history'
const FOLDERS_KEY = 'smartnote-folders'
const MAX_NOTE_LENGTH = 10_000

const STARTER_FOLDERS = [
  { id: 'class-notes', name: 'Class Notes', tone: 'blue' },
  { id: 'ai-ml', name: 'AI & ML', tone: 'coral' },
  { id: 'exam-prep', name: 'Exam Prep', tone: 'yellow' },
]

const SAMPLE_NOTES = [
  {
    id: 'sample-neural-networks',
    title: 'Neural Networks',
    folder_id: 'ai-ml',
    summary: 'Neural networks learn patterns through layers of connected units. Training adjusts the connections to reduce prediction errors.',
    notes: 'Neural networks are machine learning models inspired by the brain. They contain input, hidden, and output layers. During training, weights are adjusted to reduce the difference between predictions and correct answers. More layers can learn complex patterns, but they may need more data and careful regularization.',
    created_at: new Date().toISOString(),
    is_sample: true,
  },
  {
    id: 'sample-operating-systems',
    title: 'Operating Systems',
    folder_id: 'class-notes',
    summary: 'An operating system manages hardware, memory, files, and processes. It gives applications a consistent way to use computer resources.',
    notes: 'An operating system manages computer hardware and software resources. Its main responsibilities include process scheduling, memory management, file systems, and device input and output. The kernel is the core part of the operating system and runs with privileged access.',
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
    is_sample: true,
  },
  {
    id: 'sample-exam-review',
    title: 'Database Revision',
    folder_id: 'exam-prep',
    summary: 'Relational databases organize information in tables. Keys connect records, while normalization reduces duplicated data.',
    notes: 'Relational databases store data in tables made up of rows and columns. A primary key uniquely identifies a row. A foreign key connects records across tables. Normalization structures tables to reduce duplication and update problems.',
    created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    is_sample: true,
  },
]

function readLocalStorage(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    return saved ?? fallback
  } catch {
    return fallback
  }
}

function makeLocalAnalysis(notes) {
  const sentences = notes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)

  const title = (sentences[0] || 'Untitled notes').replace(/[.!?]+$/, '').slice(0, 64)

  return {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    title,
    summary: sentences.slice(0, 3).join(' ') || notes,
    key_points: sentences.slice(0, 5),
    quiz_questions: [],
    notes,
    is_demo: true,
  }
}

function formatDate(dateString, compact = false) {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return new Intl.DateTimeFormat(undefined, compact
    ? { month: 'short', day: 'numeric' }
    : { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 40 34" aria-hidden="true" className="folder-icon">
      <path d="M3.5 8.2A4.2 4.2 0 0 1 7.7 4h9l4 4h11.6a4.2 4.2 0 0 1 4.2 4.2v13.6a4.2 4.2 0 0 1-4.2 4.2H7.7a4.2 4.2 0 0 1-4.2-4.2V8.2Z" fill="currentColor" />
      <path d="M4.5 12h31" stroke="white" strokeOpacity=".45" strokeWidth="1.5" />
    </svg>
  )
}

function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="note-icon">
      <path d="M6 3.75h8l4.25 4.3v11.2A1.75 1.75 0 0 1 16.5 21h-10A1.75 1.75 0 0 1 4.75 19.25v-13.75A1.75 1.75 0 0 1 6.5 3.75Z" fill="currentColor" />
      <path d="M13.75 4v4.5h4.5" fill="none" stroke="white" strokeOpacity=".8" strokeWidth="1.4" />
      <path d="M8 12h7.5M8 15.5h7.5" stroke="white" strokeOpacity=".78" strokeLinecap="round" strokeWidth="1.3" />
    </svg>
  )
}

function App() {
  const [page, setPage] = useState('notes')
  const [notes, setNotes] = useState('')
  const [history, setHistory] = useState(() => readLocalStorage(HISTORY_KEY, []))
  const [folders, setFolders] = useState(() => readLocalStorage(FOLDERS_KEY, STARTER_FOLDERS))
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedFolder, setSelectedFolder] = useState(null)
  const [showFolderForm, setShowFolderForm] = useState(false)
  const [folderName, setFolderName] = useState('')

  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)) } catch { /* storage can be unavailable */ }
  }, [history])

  useEffect(() => {
    try { localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)) } catch { /* storage can be unavailable */ }
  }, [folders])

  const shownNotes = useMemo(() => {
    const source = history.length > 0 ? history : SAMPLE_NOTES
    const query = search.trim().toLowerCase()

    return source.filter((item) => {
      const matchesFolder = !selectedFolder || item.folder_id === selectedFolder
      const matchesQuery = !query || `${item.title} ${item.summary}`.toLowerCase().includes(query)
      return matchesFolder && matchesQuery
    })
  }, [history, search, selectedFolder])

  function beginNewAnalysis() {
    setPage('analysis')
    setNotes('')
    setResult(null)
    setError('')
  }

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
        if (!response.ok) throw new Error(data.error || 'The analysis could not be completed.')
        analysis = { ...data, notes: cleanNotes, is_demo: false }
      } else {
        analysis = makeLocalAnalysis(cleanNotes)
      }

      analysis.folder_id = selectedFolder || folders[0]?.id || null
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

  function addFolder(event) {
    event.preventDefault()
    const cleanName = folderName.trim()
    if (!cleanName) return

    const tones = ['blue', 'coral', 'yellow', 'mint', 'lilac']
    const folder = {
      id: crypto.randomUUID(),
      name: cleanName,
      tone: tones[folders.length % tones.length],
    }
    setFolders((currentFolders) => [...currentFolders, folder])
    setSelectedFolder(folder.id)
    setFolderName('')
    setShowFolderForm(false)
  }

  function openSampleNote(item) {
    if (!item.is_sample) {
      openSavedAnalysis(item)
      return
    }
    setNotes(item.notes)
    setResult(null)
    setError('')
    setSelectedFolder(item.folder_id)
    setPage('analysis')
  }

  const selectedFolderName = folders.find((folder) => folder.id === selectedFolder)?.name

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#my-notes" onClick={() => setPage('notes')}>
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>SmartNote</span>
        </a>

        <button className="new-analysis-button" onClick={beginNewAnalysis}>
          <span aria-hidden="true">＋</span> New Analysis
        </button>

        <p className="nav-heading">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={`nav-item ${page === 'notes' ? 'is-active' : ''}`} onClick={() => { setPage('notes'); setSelectedFolder(null) }}>
            <span className="nav-symbol" aria-hidden="true">▤</span> My Notes
          </button>
          <button className={`nav-item ${page === 'history' ? 'is-active' : ''}`} onClick={() => setPage('history')}>
            <span className="nav-symbol history-symbol" aria-hidden="true">◷</span> History
            <span className="nav-count">{history.length}</span>
          </button>
        </nav>

        <div className="sidebar-note">
          <span className="status-dot" />
          <p>Your folders and notes are saved in this browser.</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">SmartNote <span>AI</span></div>
          {page === 'notes' ? (
            <label className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 4.1 4.1" /></svg>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes" aria-label="Search notes" />
            </label>
          ) : <span className="topbar-context">Your study workspace</span>}
          <div className="profile-chip"><span className="profile-avatar">S</span><span>My workspace</span></div>
        </header>

        {page === 'notes' && (
          <section className="page-content dashboard-page" id="my-notes">
            <div className="page-heading dashboard-heading">
              <div>
                <p className="eyebrow">YOUR WORKSPACE</p>
                <h1>My Notes</h1>
                <p className="page-description">Keep your study notes together and easy to find.</p>
              </div>
              <button className="primary-button dashboard-new-button" onClick={beginNewAnalysis}>＋ <span>New Analysis</span></button>
            </div>

            <section className="dashboard-section" aria-labelledby="folders-title">
              <div className="section-heading-row">
                <div>
                  <h2 id="folders-title">Recent folders</h2>
                  <p>Choose a folder to see its notes.</p>
                </div>
                {selectedFolder && <button className="clear-filter-button" onClick={() => setSelectedFolder(null)}>Show all notes</button>}
              </div>
              <div className="folder-grid">
                {folders.map((folder, index) => (
                  <button
                    className={`folder-card tone-${folder.tone} ${selectedFolder === folder.id ? 'folder-selected' : ''}`}
                    key={folder.id}
                    onClick={() => setSelectedFolder(selectedFolder === folder.id ? null : folder.id)}
                    style={{ '--card-delay': `${index * 55}ms` }}
                  >
                    <div className="folder-card-top">
                      <FolderIcon />
                      <span className="folder-menu-mark" aria-hidden="true">•••</span>
                    </div>
                    <span className="folder-name">{folder.name}</span>
                    <span className="folder-meta">{history.filter((item) => item.folder_id === folder.id).length} saved notes</span>
                  </button>
                ))}
                <button className="create-folder-card" onClick={() => setShowFolderForm(true)}>
                  <span className="create-folder-plus" aria-hidden="true">＋</span>
                  <span>New folder</span>
                </button>
              </div>
            </section>

            <section className="dashboard-section notes-section" aria-labelledby="notes-title">
              <div className="section-heading-row notes-heading-row">
                <div>
                  <h2 id="notes-title">{selectedFolderName || 'My Notes'}</h2>
                  <p>{history.length ? 'Your recent analyses and study notes.' : 'A few examples to show how your notes will look.'}</p>
                </div>
                <span className="notes-count">{shownNotes.length} {shownNotes.length === 1 ? 'note' : 'notes'}</span>
              </div>

              {shownNotes.length === 0 ? (
                <div className="empty-state notes-empty-state">
                  <h3>{search ? 'No notes match that search' : 'Nothing saved in this folder yet'}</h3>
                  <p>{search ? 'Try another title or keyword.' : 'Create an analysis to add your first note here.'}</p>
                  {!search && <button className="text-button" onClick={beginNewAnalysis}>Start a new analysis →</button>}
                </div>
              ) : (
                <div className="notes-grid">
                  {shownNotes.map((item, index) => (
                    <button className={`note-card note-tone-${index % 4}`} key={item.id} onClick={() => openSampleNote(item)} style={{ '--card-delay': `${index * 60}ms` }}>
                      <div className="note-card-topline">
                        <span>{formatDate(item.created_at, true)}</span>
                        <NoteIcon />
                      </div>
                      <span className="note-card-title">{item.title}</span>
                      <span className="note-card-summary">{item.summary}</span>
                      <span className="note-card-footer"><span className="note-status-dot" /> {item.is_sample ? 'Example note' : 'Saved analysis'}</span>
                    </button>
                  ))}
                  <button className="create-note-card" onClick={beginNewAnalysis}>
                    <span className="create-note-plus" aria-hidden="true">＋</span>
                    <span>New Analysis</span>
                    <small>Start with your notes</small>
                  </button>
                </div>
              )}
            </section>
          </section>
        )}

        {page === 'analysis' && (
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
                onChange={(event) => { setNotes(event.target.value); if (error) setError('') }}
                placeholder="Paste lecture notes or study material here..."
                rows={10}
              />
              <div className="form-footer">
                <span className="character-count">{notes.length.toLocaleString()} / {MAX_NOTE_LENGTH.toLocaleString()}</span>
                <button className="primary-button" type="submit" disabled={isLoading}>
                  {isLoading ? 'Analysing…' : 'Analyse'} {!isLoading && <span aria-hidden="true">→</span>}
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
                    <ul className="key-points">{result.key_points.map((point, index) => <li key={`${index}-${point}`}>{point}</li>)}</ul>
                  </section>
                )}
                {result.quiz_questions?.length > 0 && (
                  <section className="result-section">
                    <h3>Review questions</h3>
                    {result.quiz_questions.map((question, index) => (
                      <div className="review-question" key={`${index}-${question.question}`}>
                        <p>{question.question}</p>
                        <ol type="A">{question.options?.map((option) => <li key={option}>{option}</li>)}</ol>
                      </div>
                    ))}
                  </section>
                )}
                {result.is_demo && <p className="demo-notice">This local demo picks key sentences from your notes. Connect the team API to generate AI results.</p>}
                <button className="text-button result-back-button" onClick={() => setPage('notes')}>← Back to My Notes</button>
              </article>
            )}
          </section>
        )}

        {page === 'history' && (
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
                <button className="text-button" onClick={beginNewAnalysis}>Start a new analysis →</button>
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
                      <button className="delete-button" onClick={() => deleteSavedAnalysis(item.id)} aria-label={`Delete ${item.title}`}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {showFolderForm && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowFolderForm(false) }}>
          <form className="folder-modal" role="dialog" aria-modal="true" aria-labelledby="folder-modal-title" onSubmit={addFolder}>
            <button type="button" className="modal-close" aria-label="Close" onClick={() => setShowFolderForm(false)}>×</button>
            <p className="eyebrow">ORGANIZE YOUR NOTES</p>
            <h2 id="folder-modal-title">Create a folder</h2>
            <label htmlFor="folder-name">Folder name</label>
            <input id="folder-name" autoFocus maxLength={40} value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="For example, Biology" />
            <button className="primary-button modal-submit" type="submit">Create folder</button>
          </form>
        </div>
      )}
    </div>
  )
}

export default App
