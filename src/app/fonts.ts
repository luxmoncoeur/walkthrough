import { JetBrains_Mono, Overpass } from "next/font/google";

// Shared by the root layout and global-error (which renders its own <html>). Only the weights in use.
const sans = Overpass({ variable: "--font-overpass", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
// Mono is for code only (Shiki output and the home code sample).
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: "400" });

export const fontVariables = `${sans.variable} ${mono.variable}`;
