import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { CustomScenarioContext } from './customScenario.context';
import {
  createStoredCustomPlan,
  readStoredCustomPlan,
  writeStoredCustomPlan,
  type SaveCustomPlanInput,
  type StoredCustomPlan,
} from './customScenario.model';

export function CustomScenarioProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [customPlan, setCustomPlan] = useState<StoredCustomPlan | null>(
    readStoredCustomPlan,
  );

  const saveCustomPlan = useCallback((input: SaveCustomPlanInput) => {
    const next = createStoredCustomPlan(input);
    setCustomPlan(next);
    writeStoredCustomPlan(next);
  }, []);

  const clearCustomPlan = useCallback(() => {
    setCustomPlan(null);
    writeStoredCustomPlan(null);
  }, []);

  const value = useMemo(
    () => ({ customPlan, saveCustomPlan, clearCustomPlan }),
    [clearCustomPlan, customPlan, saveCustomPlan],
  );

  return (
    <CustomScenarioContext.Provider value={value}>
      {children}
    </CustomScenarioContext.Provider>
  );
}
