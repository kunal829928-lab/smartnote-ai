export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 text-slate-900">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">
          SmartNote AI
        </p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Your study space starts here.
        </h1>
        <p className="mt-4 max-w-prose leading-7 text-slate-600">
          We’ll build this one piece at a time: first the note input, then the study pack,
          quiz, and saved history.
        </p>
        <div className="mt-8 rounded-2xl bg-indigo-50 p-5 text-sm leading-6 text-indigo-950">
          <span className="font-semibold">Setup complete.</span> This page is rendered by
          a React component and styled with Tailwind CSS.
        </div>
      </section>
    </main>
  )
}
