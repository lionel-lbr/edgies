import type { Move } from "@edgies/core";
import type React from "react";

type MoveHistoryProps = {
  readonly moves: readonly Move[];
};

export function MoveHistory({ moves }: MoveHistoryProps): React.JSX.Element {
  return (
    <section className="move-history" aria-labelledby="move-history-title">
      <h2 id="move-history-title">Move history</h2>
      {moves.length === 0 ? (
        <p>No moves yet.</p>
      ) : (
        <ol>
          {moves.map((move, index) => (
            <li key={`${move.edgeId}-${String(index)}`}>
              <span>
                {move.player} claimed {move.edgeId}
              </span>
              {move.completedFaceIds.length > 0 ? (
                <small>completed {move.completedFaceIds.join(", ")}</small>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
