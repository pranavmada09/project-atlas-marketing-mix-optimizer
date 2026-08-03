import { createContext } from 'react';
import type { CustomScenarioContextValue } from './customScenario.model';

export const CustomScenarioContext =
  createContext<CustomScenarioContextValue | null>(null);
