"use client";

import { Component, type ReactNode } from "react";

/** Shows something simpler when an optional part fails, so it never takes the page down. */
export class Fallback extends Component<{ to: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.to : this.props.children;
  }
}
