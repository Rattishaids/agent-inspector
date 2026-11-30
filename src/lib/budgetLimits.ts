export const workspaceCeilings = Object.freeze({cloudRequests:100,estimatedTokens:100_000})

export function estimateTextReservation(text: string, outputTokens: number) {
  return new TextEncoder().encode(text).length + outputTokens
}

export function availableCampaignAllowance(
  usage:{cloudAttempts:number;estimatedTokens:number},
  mission:{maxCloudLeases:number;maxEstimatedTokens:number},
  ceilings:{cloudRequests:number;estimatedTokens:number}=workspaceCeilings,
) {
  return {
    cloudRequests:Math.max(0,Math.min(mission.maxCloudLeases,Math.min(ceilings.cloudRequests,workspaceCeilings.cloudRequests)-usage.cloudAttempts)),
    estimatedTokens:Math.max(0,Math.min(mission.maxEstimatedTokens,Math.min(ceilings.estimatedTokens,workspaceCeilings.estimatedTokens)-usage.estimatedTokens)),
  }
}
