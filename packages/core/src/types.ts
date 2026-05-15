export type PlayerId = "RED" | "BLUE";

export type VertexId = string;
export type EdgeId = string;
export type FaceId = string;

export type Winner = PlayerId | "DRAW";
export type AiDifficulty = "easy" | "medium" | "difficult";

export type Vertex = {
  readonly id: VertexId;
  readonly x: number;
  readonly y: number;
};

export type Edge = {
  readonly id: EdgeId;
  readonly vertices: readonly [VertexId, VertexId];
  readonly adjacentFaceIds: readonly FaceId[];
  readonly owner: PlayerId | null;
  readonly played: boolean;
};

export type Face = {
  readonly id: FaceId;
  readonly edgeIds: readonly EdgeId[];
};

export type Board = {
  readonly width: number;
  readonly height: number;
  readonly vertices: readonly Vertex[];
  readonly edges: readonly Edge[];
  readonly faces: readonly Face[];
};

export type Scores = Readonly<Record<PlayerId, number>>;

export type GameStatus = "PLAYING" | "FINISHED";

export type Move = {
  readonly player: PlayerId;
  readonly edgeId: EdgeId;
  readonly completedFaceIds: readonly FaceId[];
  readonly scoresAfterMove: Scores;
};

export type GameState = {
  readonly board: Board;
  readonly currentPlayer: PlayerId;
  readonly scores: Scores;
  readonly status: GameStatus;
  readonly winner: Winner | null;
  readonly moveHistory: readonly Move[];
};
