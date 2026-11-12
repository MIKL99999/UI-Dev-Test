/** Every key of the UI query cache, in one place. */
export const queryKeys = {
  seriesTree: () => ['seriesTree'] as const,
  observations: (seriesId: number | null) =>
    ['observations', seriesId] as const,
};
