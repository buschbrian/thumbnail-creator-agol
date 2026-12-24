import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@fontsource-variable/dm-sans";
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/archivo";
import "@fontsource-variable/overpass";
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/jetbrains-mono";
import "@esri/calcite-components/main.css";
import "./setupCalcite";
import "./theme.css";
import { App } from "./App";
import { createStarterState, useEditorStore } from "./state/store";

const container = document.getElementById("root");
if (!container) throw new Error("Root container missing");

useEditorStore.setState(createStarterState());
useEditorStore.temporal.getState().clear();

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
