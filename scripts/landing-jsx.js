// Used only by the single-file build, where image URLs must resolve without a server.
import { createElement, Fragment } from "react";
export const paraFragment = Fragment;
export function paraElement(type, props, ...children) {
  const data = type === "img" && window.paraAssets[props?.src];
  return createElement(
    type,
    data ? { ...props, src: data } : props,
    ...children,
  );
}
