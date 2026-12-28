"use client";
import dynamic from "next/dynamic";

export default dynamic(() => import("../../src/Para.jsx"), {
  ssr: false,
  loading: () => <div style={{ minHeight: "100svh", background: "#050506" }} />,
});
