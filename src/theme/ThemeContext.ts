// theme/ThemeContext.tsx
import { createContext, useContext } from "react";
import { LIGHT } from "./theme";
export const ThemeCtx = createContext(LIGHT);
export const useTheme = () => useContext(ThemeCtx);