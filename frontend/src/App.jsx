import { useEffect, useMemo, useRef, useState } from 'react'
import './style.css'

const HISTORY_KEY = 'smartnote-analysis-history'
const FOLDERS_KEY = 'smartnote-folders'
const TASKS_KEY = 'smartnote-tasks'
const MAX_NOTE_LENGTH = 10_000
const DAY = 86_400_000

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
    created_at: new Date(Date.now() - DAY).toISOString(),
    is_sample: true,
  },
  {
    id: 'sample-exam-review',
    title: 'Database Revision',
    folder_id: 'exam-prep',
    summary: 'Relational databases organize information in tables. Keys connect records, while normalization reduces duplicated data.',
    notes: 'Relational databases store data in tables made up of rows and columns. A primary key uniquely identifies a row. A foreign key connects records across tables. Normalization structures tables to reduce duplication and update problems.',
    created_at: new Date(Date.now() - 2 * DAY).toISOString(),
    is_sample: true,
  },
]

const STOP_WORDS = new Set(['about', 'after', 'also', 'because', 'between', 'could', 'during', 'other', 'should', 'their', 'there', 'these', 'those', 'through', 'under', 'where', 'which', 'while', 'would'])

function readList(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    return Array.isArray(saved) ? saved : fallback
  } catch {
    return fallback
  }
}

// crypto.randomUUID only works on https or localhost
function newId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// Local date as YYYY-MM-DD, so two dates can be compared as text
function dayString(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function isDue(item) {
  return Boolean(item.review_on) && item.review_on <= dayString()
}

function shuffle(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// Fill-in-the-blank questions made from the notes (English text only)
function makeQuiz(sentences) {
  const keywords = (text) => (text.match(/[A-Za-z]{5,}/g) || [])
    .map((word) => word.toLowerCase())
    .filter((word) => !STOP_WORDS.has(word))
  const pool = [...new Set(sentences.flatMap(keywords))]
  const used = new Set()
  const questions = []

  for (const sentence of sentences) {
    const present = keywords(sentence)
    const answer = present.filter((word) => !used.has(word)).sort((a, b) => b.length - a.length)[0]
    const others = shuffle(pool.filter((word) => !present.includes(word))).slice(0, 3)
    if (!answer || others.length < 3) continue
    used.add(answer)
    questions.push({
      question: sentence.replace(new RegExp(`\\b${answer}\\b`, 'gi'), '_____'),
      options: shuffle([answer, ...others]),
      answer,
    })
    if (questions.length === 5) break
  }
  return questions
}

function splitSentences(notes) {
  return notes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function makeTitle(notes) {
  return (splitSentences(notes)[0] || 'Untitled notes').replace(/[.!?]+$/, '').slice(0, 64)
}

function makeLocalAnalysis(notes) {
  const sentences = splitSentences(notes)
  return {
    title: makeTitle(notes),
    summary: sentences.slice(0, 3).join(' ') || notes,
    key_points: sentences.slice(0, 5),
    quiz_questions: makeQuiz(sentences),
    is_demo: true,
  }
}

async function requestAnalysis(apiBaseUrl, notes) {
  const response = await fetch(`${apiBaseUrl}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
    signal: AbortSignal.timeout(30_000),
  })
  // An error page may not be JSON, so do not let parsing crash the message
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || 'The analysis could not be completed.')
  return { ...data, is_demo: false }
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

function Quiz({ questions, onFinish }) {
  const [answers, setAnswers] = useState({})
  const [checked, setChecked] = useState(false)

  // Only questions that come with a correct answer can be scored
  const scorable = questions.filter((q) => q.options?.includes(q.answer))
  const score = questions.filter((q, i) => q.options?.includes(q.answer) && answers[i] === q.answer).length
  const allAnswered = questions.every((q, i) => !q.options?.includes(q.answer) || answers[i])

  function check() {
    setChecked(true)
    onFinish(score, scorable.length)
  }

  return (
    <section className="result-section">
      <h3>Test yourself</h3>
      {questions.map((q, i) => (
        <fieldset className="quiz-question" key={`${i}-${q.question}`} disabled={checked}>
          <legend>{i + 1}. {q.question}</legend>
          {q.options?.map((option) => {
            const mark = !checked ? '' : option === q.answer ? 'is-right' : answers[i] === option ? 'is-wrong' : ''
            return (
              <label className={`quiz-option ${mark}`} key={option}>
                <input type="radio" name={`q${i}`} checked={answers[i] === option} onChange={() => setAnswers({ ...answers, [i]: option })} />
                <span>{option}</span>
                {mark && <em>{mark === 'is-right' ? 'Correct' : 'Your answer'}</em>}
              </label>
            )
          })}
        </fieldset>
      ))}
      {scorable.length > 0 && (checked ? (
        <div className="quiz-score" role="status">
          <strong>{score} / {scorable.length}</strong>
          <button type="button" className="text-button" onClick={() => { setAnswers({}); setChecked(false) }}>Try again</button>
        </div>
      ) : (
        <button type="button" className="primary-button" onClick={check} disabled={!allAnswered}>Check answers</button>
      ))}
    </section>
  )
}

function StylusPad({ value, onChange }) {
  const canvasRef = useRef(null)
  const drawingRef = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !value) return
    const context = canvas.getContext('2d')
    const image = new Image()
    image.onload = () => context.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.src = value
  }, [value])

  function point(event) {
    const canvas = canvasRef.current
    const bounds = canvas.getBoundingClientRect()
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    }
  }

  function beginStroke(event) {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const position = point(event)
    drawingRef.current = true
    canvas.setPointerCapture(event.pointerId)
    context.beginPath()
    context.moveTo(position.x, position.y)
    context.strokeStyle = '#f0a38e'
    context.lineWidth = event.pointerType === 'pen' ? 3 : 4
    context.lineCap = 'round'
    context.lineJoin = 'round'
  }

  function continueStroke(event) {
    if (!drawingRef.current) return
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const position = point(event)
    context.lineTo(position.x, position.y)
    context.stroke()
  }

  function finishStroke() {
    if (!drawingRef.current) return
    drawingRef.current = false
    onChange(canvasRef.current.toDataURL('image/png'))
  }

  function clearPad() {
    const canvas = canvasRef.current
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
    onChange('')
  }

  return (
    <section className="stylus-section" aria-labelledby="stylus-title">
      <div className="stylus-heading">
        <div>
          <h2 id="stylus-title">Handwriting pad</h2>
          <p>Write or sketch with a stylus, touch, or mouse.</p>
        </div>
        <button className="text-button stylus-clear" type="button" onClick={clearPad}>Clear</button>
      </div>
      <canvas
        ref={canvasRef}
        className="stylus-canvas"
        width="960"
        height="240"
        aria-label="Handwriting pad. Draw with a stylus, finger, or mouse."
        onPointerDown={beginStroke}
        onPointerMove={continueStroke}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
      <p className="stylus-note">Your sketch is saved with the analysis. Handwriting is not converted to text.</p>
    </section>
  )
}

function App() {
  const [page, setPage] = useState('notes')
  const [notes, setNotes] = useState('')
  const [history, setHistory] = useState(() => readList(HISTORY_KEY, []))
  const [folders, setFolders] = useState(() => readList(FOLDERS_KEY, STARTER_FOLDERS))
  const [tasks, setTasks] = useState(() => readList(TASKS_KEY, []))
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedFolder, setSelectedFolder] = useState(null)
  const [showFolderForm, setShowFolderForm] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [folderId, setFolderId] = useState('')
  const [drawing, setDrawing] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskPriority, setTaskPriority] = useState('medium')

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [history])

  useEffect(() => {
    try { localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)) } catch { /* storage can be unavailable */ }
  }, [folders])

  useEffect(() => {
    try { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)) } catch { /* storage can be unavailable */ }
  }, [tasks])

  const dueNotes = history.filter(isDue)
  const sortedTasks = useMemo(() => [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed)
    const rank = { high: 0, medium: 1, low: 2 }
    return rank[a.priority] - rank[b.priority]
  }), [tasks])

  const shownNotes = useMemo(() => {
    const source = history.length > 0 ? history : SAMPLE_NOTES
    const query = search.trim().toLowerCase()

    return source.filter((item) => {
      const matchesFolder = !selectedFolder || item.folder_id === selectedFolder
      const matchesQuery = !query || `${item.title} ${item.summary} ${item.notes || ''}`.toLowerCase().includes(query)
      return matchesFolder && matchesQuery
    })
  }, [history, search, selectedFolder])

  function beginNewAnalysis() {
    setPage('analysis')
    setNotes('')
    setResult(null)
    setError('')
    setFolderId(selectedFolder || folders[0]?.id || '')
    setDrawing('')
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
      const data = apiBaseUrl
        ? await requestAnalysis(apiBaseUrl, cleanNotes)
        : makeLocalAnalysis(cleanNotes)

      // If a saved note is open, update it instead of saving a copy
      const existing = history.find((item) => item.id === result?.id)
      const analysis = {
        ...data,
        id: existing?.id || data.id || newId(),
        created_at: existing?.created_at || data.created_at || new Date().toISOString(),
        title: data.title || makeTitle(cleanNotes),
        notes: cleanNotes,
        drawing,
        folder_id: folderId || folders[0]?.id || null,
      }

      setResult(analysis)
      setHistory((current) => [analysis, ...current.filter((item) => item.id !== analysis.id)])
    } catch (requestError) {
      setError(requestError.message || 'Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  function saveScore(score, total) {
    const percent = score / total
    const days = percent < 0.6 ? 1 : percent < 0.8 ? 3 : 7
    const update = {
      last_score: score,
      last_total: total,
      review_on: dayString(new Date(Date.now() + days * DAY)),
    }
    setResult((current) => ({ ...current, ...update }))
    setHistory((current) => current.map((item) => (item.id === result.id ? { ...item, ...update } : item)))
  }

  function openSavedAnalysis(item) {
    setResult(item)
    setNotes(item.notes || '')
    setDrawing(item.drawing || '')
    setFolderId(item.folder_id || folders[0]?.id || '')
    setError('')
    setPage('analysis')
  }

  function deleteSavedAnalysis(item) {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return
    setHistory((current) => current.filter((entry) => entry.id !== item.id))
    if (result?.id === item.id) setResult(null)
  }

  function addTask(event) {
    event.preventDefault()
    const title = taskTitle.trim()
    if (!title) return
    setTasks((current) => [...current, { id: newId(), title, priority: taskPriority, completed: false }])
    setTaskTitle('')
    setTaskPriority('medium')
  }

  function toggleTask(id) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, completed: !task.completed } : task))
  }

  function deleteTask(id) {
    setTasks((current) => current.filter((task) => task.id !== id))
  }

  function addFolder(event) {
    event.preventDefault()
    const cleanName = folderName.trim()
    if (!cleanName) return

    const tones = ['blue', 'coral', 'yellow', 'mint', 'lilac']
    const folder = { id: newId(), name: cleanName, tone: tones[folders.length % tones.length] }
    setFolders((currentFolders) => [...currentFolders, folder])
    setSelectedFolder(folder.id)
    setFolderName('')
    setShowFolderForm(false)
  }

  function openNote(item) {
    if (!item.is_sample) {
      openSavedAnalysis(item)
      return
    }
    setNotes(item.notes)
    setDrawing('')
    setResult(null)
    setError('')
    setFolderId(item.folder_id)
    setPage('analysis')
  }

  const selectedFolderName = folders.find((folder) => folder.id === selectedFolder)?.name
  const isSavedOpen = history.some((item) => item.id === result?.id)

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
          <button className={`nav-item ${page === 'tasks' ? 'is-active' : ''}`} onClick={() => setPage('tasks')}>
            <span className="nav-symbol" aria-hidden="true">✓</span> To-do list
            <span className="nav-count">{tasks.filter((task) => !task.completed).length}</span>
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

        {saveFailed && <p className="error-message" role="alert">This browser could not save your notes. Keep a copy before closing the page.</p>}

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

            {dueNotes.length > 0 && (
              <section className="due-panel" aria-labelledby="due-title">
                <h2 id="due-title">Revise today ({dueNotes.length})</h2>
                {dueNotes.map((item) => (
                  <button className="due-row" key={item.id} onClick={() => openSavedAnalysis(item)}>
                    <span>{item.title}</span>
                    <small>Last score {item.last_score}/{item.last_total}</small>
                  </button>
                ))}
              </section>
            )}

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
                    <button className={`note-card note-tone-${index % 4}`} key={item.id} onClick={() => openNote(item)} style={{ '--card-delay': `${index * 60}ms` }}>
                      <div className="note-card-topline">
                        <span>{formatDate(item.created_at, true)}</span>
                        <NoteIcon />
                      </div>
                      <span className="note-card-title">{item.title}</span>
                      <span className="note-card-summary">{item.summary}</span>
                      <span className="note-card-footer"><span className="note-status-dot" /> {item.is_sample ? 'Example note' : item.last_total ? `Quiz ${item.last_score}/${item.last_total}` : 'Not tested yet'}</span>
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
              <h1>{isSavedOpen ? 'Saved Analysis' : 'New Analysis'}</h1>
              <p className="page-description">Paste your notes, read the key points, then test yourself.</p>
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
              <StylusPad value={drawing} onChange={setDrawing} />
              <label className="folder-picker">
                Save in
                <select value={folderId} onChange={(event) => setFolderId(event.target.value)}>
                  {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                </select>
              </label>
              <div className="form-footer">
                <span className="character-count">{notes.length.toLocaleString()} / {MAX_NOTE_LENGTH.toLocaleString()}</span>
                <button className="primary-button" type="submit" disabled={isLoading}>
                  {isLoading ? 'Analysing…' : isSavedOpen ? 'Update analysis' : 'Analyse'} {!isLoading && <span aria-hidden="true">→</span>}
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
                {result.drawing && (
                  <section className="result-section">
                    <h3>Handwriting sketch</h3>
                    <img className="saved-sketch" src={result.drawing} alt="Handwritten sketch saved with these notes" />
                  </section>
                )}
                {result.quiz_questions?.length > 0 && (
                  <Quiz key={`${result.id}-${result.quiz_questions[0].question}`} questions={result.quiz_questions} onFinish={saveScore} />
                )}
                {result.review_on && <p className="next-review">Next revision: {formatDate(`${result.review_on}T00:00`, true)}</p>}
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
                      <button className="delete-button" onClick={() => deleteSavedAnalysis(item)} aria-label={`Delete ${item.title}`}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {page === 'tasks' && (
          <section className="page-content" id="todo-list">
            <div className="page-heading">
              <p className="eyebrow">WORKSPACE / TASKS</p>
              <h1>To-do list</h1>
              <p className="page-description">Keep your next study steps clear and sorted by priority.</p>
            </div>
            <form className="task-form" onSubmit={addTask}>
              <label className="sr-only" htmlFor="task-title">Task</label>
              <input id="task-title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Add a study task…" maxLength={120} required />
              <label className="sr-only" htmlFor="task-priority">Priority</label>
              <select id="task-priority" value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)}>
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>
              <button className="primary-button" type="submit">＋ Add task</button>
            </form>
            {sortedTasks.length === 0 ? (
              <div className="empty-state task-empty-state">
                <h2>Nothing on your list yet</h2>
                <p>Add a study task and choose how important it is.</p>
              </div>
            ) : (
              <ul className="task-list">
                {sortedTasks.map((task) => (
                  <li className={`task-row ${task.completed ? 'task-completed' : ''}`} key={task.id}>
                    <label className="task-check-label">
                      <input type="checkbox" checked={task.completed} onChange={() => toggleTask(task.id)} aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`} />
                      <span>{task.title}</span>
                    </label>
                    <span className={`priority-badge priority-${task.priority}`}>{task.priority} priority</span>
                    <button className="delete-button" type="button" onClick={() => deleteTask(task.id)} aria-label={`Remove ${task.title}`}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>

      {showFolderForm && (
        <div className="modal-backdrop" onKeyDown={(event) => { if (event.key === 'Escape') setShowFolderForm(false) }} onMouseDown={(event) => { if (event.target === event.currentTarget) setShowFolderForm(false) }}>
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
