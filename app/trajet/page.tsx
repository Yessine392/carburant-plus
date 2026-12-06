// Mode trajet : stations les moins chères le long d'un itinéraire.
import type { Metadata } from "next";
import { Application } from "@/components/Application";

export const metadata: Metadata = { title: "Sur mon trajet" };

export default function Trajet() {
  return <Application modeInitial="trajet" />;
}
