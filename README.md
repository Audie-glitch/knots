# Knots

A live graph from a text list. No diagram rebuild.

Dynamic web-embedded causal and dependency graph visualizer. Teams and researchers paste a structured edge list or a small JSON graph and get an interactive force-layout that updates as the text changes.

## What it does

- Left pane: paste or edit edges as A -> B or A -> B : reason. Hash comments are ignored. A lone name is an isolated node. id = label sets a display name.
- JSON is accepted when the source starts with a brace: nodes and edges arrays.
- Right pane: live interactive graph. Drag nodes. Click a node to highlight its neighbors. Double-click a node to unpin it.
- Load sample: a small product-launch dependency graph (Spec, Design, Build, QA, Launch, Copy, Legal).
- Add a node or an edge from the forms without leaving the page.
- Export SVG, or copy the current edge list to the clipboard.
- Print-friendly: the editor and chrome hide, the graph prints on a white page.
- Last graph persists in this browser under the localStorage key knots-v1.

## Port

Vite is bound to 127.0.0.1 port 5181 (strict).

## How to try

Needs Node.js 20+. Change into this folder, install dependencies, then start the dev script. Vite stays on port 5181.

1. Open the app on port 5181.
2. Click Load sample if the editor is empty.
3. Drag Launch. Click Design. Build, Copy, and Spec should stay bright.
4. Add an edge, for example Support -> Launch.
5. Click Copy edges or Export SVG.
6. Reload the page. The last graph is still there.

Scripts in package.json: dev, build, preview.

## Scope

Local-only Vite + React + TypeScript app. Client-side. No login, no payments, no cloud, no analytics. Nothing is posted. Does not clone remotes or deploy.
