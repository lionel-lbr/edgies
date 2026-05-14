import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "../src/App";

describe("@edgies/web", () => {
  it("renders the placeholder app with data from core", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Edge control starts here." })).toBeInTheDocument();
    expect(screen.getByText("RED")).toBeInTheDocument();
  });
});
