import { useContext } from 'react';
import { CustomScenarioContext } from './customScenario.context';

export function useCustomScenario() {
  const context = useContext(CustomScenarioContext);
  if (!context) {
    throw new Error(
      'useCustomScenario must be used within CustomScenarioProvider',
    );
  }
  return context;
}
