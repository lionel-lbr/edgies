import type { Edge, GameState, Vertex } from "@edgies/core";
import type React from "react";
import { useMemo } from "react";

type BoardProps = {
  readonly game: GameState;
  readonly legalMoves: readonly string[];
  readonly disabled: boolean;
  readonly onEdgeClick: (edgeId: string) => void;
};

const CELL_SIZE = 80;
const PADDING = 32;

export function Board({ game, legalMoves, disabled, onEdgeClick }: BoardProps): React.JSX.Element {
  const vertexMap = useMemo(() => createVertexMap(game.board.vertices), [game.board.vertices]);
  const boardWidth = game.board.width * CELL_SIZE + PADDING * 2;
  const boardHeight = game.board.height * CELL_SIZE + PADDING * 2;
  const legalMoveSet = useMemo(() => new Set(legalMoves), [legalMoves]);

  return (
    <div className="board-frame">
      <svg
        aria-label="Edgies board"
        className="board-svg"
        role="img"
        viewBox={`0 0 ${String(boardWidth)} ${String(boardHeight)}`}
      >
        {game.board.edges.map((edge) => {
          const points = edgePoints(edge, vertexMap);
          const isPlayable = !disabled && legalMoveSet.has(edge.id);

          return (
            <g key={edge.id}>
              <line
                aria-label={`Edge ${edge.id}`}
                className={edgeClassName(edge, isPlayable)}
                data-edge-id={edge.id}
                onClick={
                  isPlayable
                    ? () => {
                        onEdgeClick(edge.id);
                      }
                    : undefined
                }
                role={isPlayable ? "button" : "presentation"}
                tabIndex={isPlayable ? 0 : undefined}
                x1={points.x1}
                x2={points.x2}
                y1={points.y1}
                y2={points.y2}
              />
              <line
                className="edge-hit-target"
                onClick={
                  isPlayable
                    ? () => {
                        onEdgeClick(edge.id);
                      }
                    : undefined
                }
                pointerEvents={isPlayable ? "stroke" : "none"}
                x1={points.x1}
                x2={points.x2}
                y1={points.y1}
                y2={points.y2}
              />
            </g>
          );
        })}

        {game.board.vertices.map((vertex) => {
          const point = vertexPoint(vertex);

          return <circle className="vertex-dot" cx={point.x} cy={point.y} key={vertex.id} r="5" />;
        })}
      </svg>
    </div>
  );
}

function createVertexMap(vertices: readonly Vertex[]): ReadonlyMap<string, Vertex> {
  return new Map(vertices.map((vertex) => [vertex.id, vertex]));
}

function edgePoints(edge: Edge, vertexMap: ReadonlyMap<string, Vertex>) {
  const first = vertexMap.get(edge.vertices[0]);
  const second = vertexMap.get(edge.vertices[1]);

  if (first === undefined || second === undefined) {
    throw new Error(`Board edge references an unknown vertex: ${edge.id}`);
  }

  const firstPoint = vertexPoint(first);
  const secondPoint = vertexPoint(second);

  return {
    x1: firstPoint.x,
    y1: firstPoint.y,
    x2: secondPoint.x,
    y2: secondPoint.y,
  };
}

function vertexPoint(vertex: Vertex) {
  return {
    x: PADDING + vertex.x * CELL_SIZE,
    y: PADDING + vertex.y * CELL_SIZE,
  };
}

function edgeClassName(edge: Edge, isPlayable: boolean): string {
  const classes = ["board-edge"];

  if (edge.owner === "RED") {
    classes.push("edge-red");
  } else if (edge.owner === "BLUE") {
    classes.push("edge-blue");
  } else {
    classes.push("edge-neutral");
  }

  if (isPlayable) {
    classes.push("edge-playable");
  }

  return classes.join(" ");
}
