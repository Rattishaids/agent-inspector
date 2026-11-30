// A ten-worker board with space in the middle for mission context.
// Spatial order follows the role registry and carries no coordination semantics.
export function socketGrid(compact: boolean, pitchX = 185, pitchY = 142, panoramic = false) {
  const columns = panoramic ? 5 : compact ? 3 : 4
  const slots = panoramic ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    : compact ? [0, 1, 2, 3, 5, 6, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]
  const width = columns * pitchX
  const rows = Math.ceil((slots[slots.length - 1] + 1) / columns)
  const aisle = panoramic ? 70 : 0
  const height = rows * pitchY + 30 + aisle
  return {
    width,
    height,
    worker(index: number) {
      const slot = slots[index]
      const row = Math.floor(slot / columns)
      return {
        x: (slot % columns + .5) * pitchX - 76,
        y: (row + .5) * pitchY - 57 + 20 + row * aisle,
      }
    },
    gateway: compact ? { x: width / 2 - 76, y: height + 18 } : { x: width + 35, y: height / 2 - 57 },
    center: { x: width / 2, y: height / 2 },
  }
}
