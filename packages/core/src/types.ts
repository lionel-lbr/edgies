export type PlayerId = "RED" | "BLUE";

export type VertexId = string;
export type EdgeId = string;
export type FaceId = string;

export type Vertex = {
  readonly id: VertexId;
};

export type Edge = {
  readonly id: EdgeId;
  readonly vertices: readonly [VertexId, VertexId];
  readonly owner: PlayerId | null;
  readonly played: boolean;
};

export type Face = {
  readonly id: FaceId;
  readonly edgeIds: readonly EdgeId[];
};

export type Board = {
  readonly vertices: readonly Vertex[];
  readonly edges: readonly Edge[];
  readonly faces: readonly Face[];
};

export type Move = {
  readonly edgeId: EdgeId;
  readonly playerId: PlayerId;
};

export type Scores = Readonly<Record<PlayerId, number>>;

export type GameStatus =
  | { readonly kind: "playing" }
  | { readonly kind: "draw" }
  | { readonly kind: "won"; readonly winner: PlayerId };

export type GameState = {
  readonly board: Board;
  readonly currentPlayer: PlayerId;
  readonly scores: Scores;
  readonly status: GameStatus;
  readonly history: readonly Move[];
};

export type CreateGameOptions = {
  readonly width?: number;
  readonly height?: number;
};
