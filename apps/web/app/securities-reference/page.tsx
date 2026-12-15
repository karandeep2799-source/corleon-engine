import type { Metadata } from "next";
import SecuritiesReferenceConsole from "./reference-console";

export const metadata: Metadata = {
  title: "Securities Reference | Corleon Engine",
  description: "Identifier validation and reference-data controls for Corleon Engine."
};

export default function SecuritiesReferencePage() {
  return <SecuritiesReferenceConsole />;
}