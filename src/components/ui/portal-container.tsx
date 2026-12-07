"use client";

import * as React from "react";

/**
 * While an element is shown full screen, the browser draws only that element and its children, so dialogs / popovers
 * that portal to <body> become invisible. A full-screen wrapper provides itself here and the portals render inside it.
 * `null` = default (document.body).
 */
export const PortalContainerContext = React.createContext<HTMLElement | null>(null);

export function usePortalContainer(): HTMLElement | null {
  return React.useContext(PortalContainerContext);
}
