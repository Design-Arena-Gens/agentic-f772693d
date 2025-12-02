"use client";

import dynamic from 'next/dynamic';
import EditorRunner from "../components/EditorRunner";

export default function Page() {
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 16, minHeight: '100vh', background: '#0b1020' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ color: 'white', margin: 0, fontSize: 24 }}>Elo Playground (Python in your browser)</h1>
        <a href="https://pyodide.org" target="_blank" rel="noreferrer" style={{ color: '#9ae6b4' }}>Powered by Pyodide</a>
      </header>
      <EditorRunner />
      <footer style={{ color: '#9aa0a6', fontSize: 12 }}>
        Tip: Edit the code and press Run. No server required.
      </footer>
    </main>
  );
}
