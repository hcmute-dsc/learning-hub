'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type {
  MyRoadmapProgress,
  RoadmapEdgeKind,
  RoadmapNodeProgress,
  RoadmapNodeView,
  RoadmapView,
} from '@hub/shared';
import { EDGE_STYLE, edgePath, type GraphLayout } from './graph-layout';
import { kickerOf, PANEL_ID, statusLabel, statusOf } from './roadmap';

/**
 * "Bản đồ học" as a graph on wide screens (learning-hub#298), like roadmap.sh. ELK placed
 * the topics and routed the lines on the server (graph-layout.ts); React Flow only draws
 * them and gives drag to move, Ctrl + wheel / pinch / buttons to zoom, and a minimap. The
 * page itself still scrolls with the wheel, so the graph never traps the reader.
 *
 * Two layers: one SVG with every line, then the topic cards. Each card names its lane (see
 * graph-layout.ts for why lanes are not boxes).
 * The cards are plain buttons (React Flow's own node focus is off), so Tab, Enter and the
 * detail panel work as on the phone layout (learning-hub#231).
 */

export interface GraphState {
  /** the topic opened in the panel, or pointed at, whose relations light up */
  focusId: string | null;
  selected: string | null;
  related: Map<string, string>;
  /** set when the explorer asks the graph to bring a topic into view */
  center: { id: string; nonce: number } | null;
}

export type GraphHandlers = {
  onOpen: (id: string) => void;
  onPoint: (id: string, pointed: boolean) => void;
  /** the explorer keeps the card buttons, to give the focus back when the panel closes */
  register: (id: string, el: HTMLButtonElement | null) => void;
};

type EdgesData = { layout: GraphLayout; focusId: string | null };
type TopicData = {
  node: RoadmapNodeView;
  lane: string | null;
  status: RoadmapNodeProgress | null;
  current: boolean;
  selected: boolean;
  relation: string | null;
  dim: boolean;
} & GraphHandlers;

const nodeTypes: NodeTypes = { edges: EdgesNode, topic: TopicNode };

export function RoadmapGraph(props: {
  map: RoadmapView;
  layout: GraphLayout;
  progress: MyRoadmapProgress | null;
  state: GraphState;
  handlers: GraphHandlers;
}) {
  return (
    <ReactFlowProvider>
      <Graph {...props} />
    </ReactFlowProvider>
  );
}

function Graph({
  map,
  layout,
  progress,
  state,
  handlers,
}: {
  map: RoadmapView;
  layout: GraphLayout;
  progress: MyRoadmapProgress | null;
  state: GraphState;
  handlers: GraphHandlers;
}) {
  const flow = useReactFlow();
  // the minimap only helps once the reader zoomed in past "the whole graph fits"
  const fitZoom = useRef<number | null>(null);
  const [zoomedIn, setZoomedIn] = useState(false);
  const currentId = progress?.current?.nodeId ?? null;
  const byId = useMemo(() => new Map(map.nodes.map((n) => [n.id, n])), [map]);
  const laneTitle = useMemo(() => new Map(map.lanes.map((l) => [l.id, l.title])), [map]);

  const nodes = useMemo((): Node[] => {
    const { focusId, selected, related } = state;
    return [
      {
        id: 'edges',
        type: 'edges',
        position: { x: 0, y: 0 },
        width: layout.width,
        height: layout.height,
        data: { layout, focusId } satisfies EdgesData,
        zIndex: 1,
      },
      ...layout.nodes.flatMap((box): Node<TopicData>[] => {
        const node = byId.get(box.id);
        if (!node) return [];
        return [
          {
            id: box.id,
            type: 'topic',
            // React Flow turns pointer events off on nodes that are neither draggable nor selectable
            className: '!pointer-events-auto',
            position: { x: box.x, y: box.y },
            width: box.width,
            height: box.height,
            zIndex: 2,
            data: {
              node,
              lane: laneTitle.get(node.lane) ?? null,
              status: statusOf(node, progress),
              current: node.id === currentId,
              selected: node.id === selected,
              relation: related.get(node.id) ?? null,
              dim: focusId !== null && node.id !== focusId && !related.has(node.id),
              ...handlers,
            },
          },
        ];
      }),
    ];
  }, [layout, byId, laneTitle, progress, currentId, state, handlers]);

  // bring a topic into view when the explorer asks (a related topic in the panel, a link)
  const { center } = state;
  useEffect(() => {
    if (!center) return;
    const box = layout.nodes.find((n) => n.id === center.id);
    if (!box) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    void flow.setCenter(box.x + box.width / 2, box.y + box.height / 2, {
      zoom: Math.max(flow.getZoom(), 0.9),
      duration: reduce ? 0 : 400,
    });
  }, [center, layout, flow]);

  return (
    <div className="h-[78vh] min-h-[32rem] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
      <ReactFlow
        nodes={nodes}
        edges={[]}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.08, maxZoom: 1 }}
        onInit={(instance) => {
          fitZoom.current = instance.getZoom();
        }}
        onMove={(_, viewport) => {
          if (fitZoom.current !== null) setZoomedIn(viewport.zoom > fitZoom.current * 1.05);
        }}
        minZoom={0.25}
        maxZoom={1.5}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        // the wheel scrolls the page; Ctrl + wheel, pinch or the buttons zoom
        zoomOnScroll={false}
        preventScrolling={false}
        zoomActivationKeyCode="Control"
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: false }}
      >
        <Background gap={24} size={1} />
        <Controls showInteractive={false} position="top-right" />
        {zoomedIn && (
          <MiniMap
            pannable
            zoomable={false}
            position="bottom-right"
            nodeColor={(n) => (n.type === 'topic' ? 'var(--color-brand-500)' : 'transparent')}
            ariaLabel="Bản đồ thu nhỏ"
          />
        )}
      </ReactFlow>
    </div>
  );
}

function EdgesNode({ data }: NodeProps<Node<EdgesData>>) {
  const { layout, focusId } = data;
  return (
    <svg
      aria-hidden="true"
      width={layout.width}
      height={layout.height}
      className="pointer-events-none overflow-visible"
    >
      <defs>
        {(Object.keys(EDGE_STYLE) as RoadmapEdgeKind[]).map((kind) => (
          <marker
            key={kind}
            id={`roadmap-head-${kind}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className={EDGE_STYLE[kind].head} />
          </marker>
        ))}
      </defs>
      {layout.edges.map((e) => {
        const touches = focusId !== null && (e.from === focusId || e.to === focusId);
        const faded = focusId !== null && !touches;
        return (
          <path
            key={e.id}
            d={edgePath(e.points)}
            fill="none"
            strokeWidth={touches ? 3 : 2}
            strokeDasharray={EDGE_STYLE[e.kind].dash}
            markerEnd={`url(#roadmap-head-${e.kind})`}
            className={`${EDGE_STYLE[e.kind].line} transition-opacity ${faded ? 'opacity-15' : ''}`}
          />
        );
      })}
    </svg>
  );
}

const FRAME: Record<RoadmapNodeProgress['status'] | 'guest' | 'planned', string> = {
  done: 'border-success-line bg-success-soft',
  in_progress: 'border-brand-500 bg-[var(--surface)]',
  not_started: 'border-[var(--border)] bg-[var(--surface)]',
  guest: 'border-[var(--border)] bg-[var(--surface)]',
  planned: 'border-dashed border-[var(--border)] bg-[var(--bg)]',
};

function TopicNode({ data }: NodeProps<Node<TopicData>>) {
  const { node, lane, status, current, selected, relation, dim } = data;
  const frame = FRAME[node.kind === 'planned' ? 'planned' : (status?.status ?? 'guest')];
  return (
    <div
      onMouseEnter={() => data.onPoint(node.id, true)}
      onMouseLeave={() => data.onPoint(node.id, false)}
      className={`group/topic relative h-full w-full transition-opacity ${dim ? 'opacity-35' : ''}`}
    >
      {(current || relation) && (
        <span className="absolute -top-3 left-3 z-[2] flex gap-1">
          {current && (
            <span className="rounded-full bg-brand-solid px-2 py-0.5 text-xs font-semibold text-white">
              Bạn đang ở đây
            </span>
          )}
          {relation && (
            <span className="rounded-full border border-info-line bg-info-soft px-2 py-0.5 text-xs font-semibold text-info">
              {relation}
            </span>
          )}
        </span>
      )}
      <button
        ref={(el) => data.register(node.id, el)}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={selected}
        aria-controls={selected ? PANEL_ID : undefined}
        aria-current={current ? 'step' : undefined}
        onClick={() => data.onOpen(node.id)}
        onFocus={() => data.onPoint(node.id, true)}
        onBlur={() => data.onPoint(node.id, false)}
        className={`nopan flex h-full w-full flex-col rounded-xl border-2 px-3 py-2.5 text-left shadow-sm transition hover:shadow-md ${frame} ${
          selected ? 'ring-2 ring-brand-solid ring-offset-2 ring-offset-[var(--bg)]' : ''
        }`}
      >
        {lane && (
          <span className="truncate text-[0.6875rem] font-bold uppercase tracking-wide text-brand">
            {lane}
          </span>
        )}
        <span className="muted truncate text-xs font-medium">{kickerOf(node)}</span>
        <span className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug group-hover/topic:text-brand">
          {node.title}
        </span>
        {status && (
          <span
            className={`mt-auto text-xs font-semibold ${
              status.status === 'done'
                ? 'text-success'
                : status.status === 'in_progress'
                  ? 'text-brand'
                  : 'muted'
            }`}
          >
            <span aria-hidden="true">
              {status.status === 'done' ? '✓ ' : status.status === 'in_progress' ? '◐ ' : '○ '}
            </span>
            {statusLabel(status)}
          </span>
        )}
      </button>
    </div>
  );
}
