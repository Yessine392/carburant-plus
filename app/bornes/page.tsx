// Mode recharge : bornes électriques autour de soi.
import type { Metadata } from "next";
import { Application } from "@/components/Application";

export const metadata: Metadata = { title: "Bornes de recharge" };

export default function Bornes() {
  return <Application modeInitial="bornes" />;
}
