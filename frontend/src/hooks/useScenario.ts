import { useMutation } from '@tanstack/react-query';
import { scenarioService } from '@/services/scenario.service';
import type { ScenarioRequest } from '@/types';

/**
 * Mutation hook for the scenario simulator.
 * Triggered on submit (not live) — the Python backend owns all arithmetic.
 */
export function useScenarioSimulation() {
  return useMutation({
    mutationFn: (payload: ScenarioRequest) => scenarioService.simulate(payload),
  });
}
