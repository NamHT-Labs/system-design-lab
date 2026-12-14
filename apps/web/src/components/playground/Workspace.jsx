'use client';

import { useEffect, useRef, useState } from 'react';
import { readJsonStorage, writeJsonStorage } from '@/lib/storage';
import Playground from './Playground';
import { chatExample, encodeProject, INITIAL_DIAGRAM, normalizeDiagram, parseProject } from './projects.mjs';
import { saveDownload } from './exportDiagram';

const KEY = 'architecture-projects-v1';
const makeId = () => crypto.randomUUID();
const newView = (name = 'Overview', diagram = INITIAL_DIAGRAM) => ({ id: makeId(), name, diagram });
const newProject = (name = 'Untitled project', view = newView()) => ({ id: makeId(), name, views: [view] });

export default function Workspace() {
  const [state, setState] = useState(null);
  const [message, setMessage] = useState('');
  const upload = useRef(null);

  useEffect(() => {
    const saved = readJsonStorage(KEY, null);
    if (saved?.projects?.length) {
      setState(saved);
      return;
    }
    const old = readJsonStorage('architecture-playground-v1', null);
    const project = newProject();
    const projects = [project];
    if (old?.nodes?.length) {
      try {
        projects.push(newProject('Recovered draft', newView('Overview', normalizeDiagram(old))));
      } catch {
        setMessage('The previous draft could not be migrated.');
      }
    }
    setState({ projects, projectId: project.id, viewId: project.views[0].id });
  }, []);

  useEffect(() => {
    if (state) writeJsonStorage(KEY, state);
  }, [state]);

  if (!state) return <p>Loading Playground…</p>;
  const project = state.projects.find((item) => item.id === state.projectId) || state.projects[0];
  const view = project.views.find((item) => item.id === state.viewId) || project.views[0];

  function modifyProject(change) {
    setState((current) => ({
      ...current, projects: current.projects.map((item) => item.id === project.id ? change(item) : item),
    }));
  }

  function addProject(item) {
    setMessage('');
    setState((current) => ({
      projects: [...current.projects, item], projectId: item.id, viewId: item.views[0].id,
    }));
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('Choose a JSON file smaller than 5 MB.');
      addProject(parseProject(await file.text(), makeId));
      setMessage('Project imported as a separate copy.');
    } catch (error) {
      setMessage(`Import failed. ${error.message}`);
    }
  }

  function addView() {
    const next = newView(`Diagram ${project.views.length + 1}`);
    setState((current) => ({
      ...current, viewId: next.id,
      projects: current.projects.map((item) => item.id === project.id ? { ...item, views: [...item.views, next] } : item),
    }));
  }

  return (
    <Playground
      key={view.id}
      initialDiagram={view.diagram}
      onDiagramChange={(diagram) => modifyProject((item) => ({
        ...item, views: item.views.map((candidate) => candidate.id === view.id ? { ...candidate, diagram } : candidate),
      }))}
      projectControls={
        <div className="pg-projects">
          <label>Open project<select value={project.id} onChange={(event) => {
            const next = state.projects.find((item) => item.id === event.target.value);
            setState((current) => ({ ...current, projectId: next.id, viewId: next.views[0].id }));
          }}>{state.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Project name<input maxLength={80} value={project.name} onChange={(event) => {
            const name = event.target.value;
            modifyProject((item) => ({ ...item, name }));
          }} /></label>
          <button onClick={() => addProject(newProject())}>New project</button>
          <label>Open diagram<select value={view.id} onChange={(event) => {
            const viewId = event.target.value;
            setState((current) => ({ ...current, viewId }));
          }}>{project.views.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Diagram name<input maxLength={80} value={view.name} onChange={(event) => {
            const name = event.target.value;
            modifyProject((item) => ({ ...item, views: item.views.map((candidate) => candidate.id === view.id ? { ...candidate, name } : candidate) }));
          }} /></label>
          <button disabled={project.views.length >= 50} onClick={addView}>New diagram</button>
          <input ref={upload} type="file" accept=".json,application/json" hidden onChange={importFile} aria-label="Project file" />
          <button onClick={() => upload.current.click()}>Import JSON</button>
          <button onClick={() => saveDownload(new Blob([encodeProject(project)], { type: 'application/json' }), 'playground-project.json')}>Export JSON</button>
          <details><summary>Examples</summary><button onClick={() => addProject(newProject('Example · Realtime chat', newView('Chat capacity test', chatExample())))}>Chat · 20k connections</button></details>
          {message && <div role="status">{message}</div>}
        </div>
      }
    />
  );
}
