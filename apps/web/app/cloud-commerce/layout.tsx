import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./cloud-commerce.css";

export const metadata: Metadata = {
  title: "Cloud & Commerce | Corleon Engine",
  description: "Manage websites, commerce catalogues, AI agents and cloud operations in Corleon Engine.",
};

export default function CloudCommerceLayout({ children }: { children: ReactNode }) {
  return children;
}
