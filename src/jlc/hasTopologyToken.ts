export const hasTopologyToken = (
  topology: unknown,
  target: "boost" | "buckboost",
): boolean => {
  const parts = String(topology ?? "").split(/[,;]/)
  for (const part of parts) {
    const cleaned = part.toLowerCase().replace(/[^a-z0-9]/g, "")
    if (cleaned === target) {
      return true
    }
  }
  return false
}
